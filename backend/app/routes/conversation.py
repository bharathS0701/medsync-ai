from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from typing import Dict, Any, List, Optional
from datetime import datetime
import os
import re
from ..core.database import db
from ..safety.red_flags import safety_layer
from ..ai.gemini_service import gemini_service, GeminiConversationResponse

router = APIRouter(tags=["Gemini Conversation API"])


class ConversationMessageRequest(BaseModel):
    encounter_id: str = Field(..., description="Unique clinical encounter identifier")
    message: str = Field(..., description="Patient input message")
    patient_id: Optional[str] = None
    mode: str = "allopathy"
    language: str = "en"


class ConversationResetRequest(BaseModel):
    encounter_id: Optional[str] = None
    patient_id: Optional[str] = None


class ConfigureGeminiRequest(BaseModel):
    api_key: str = Field(..., min_length=10)
    model_name: Optional[str] = "gemini-3.7-flash"


class ConversationMessageResponse(BaseModel):
    encounter_id: str
    question: Optional[str] = None
    target_parameter: Optional[str] = None
    clinical_state: Dict[str, Any]
    quick_options: List[str] = []
    status: str  # CONTINUE, COMPLETE, RED_FLAG
    red_flags: List[str] = []
    ai_provider: str = "gemini"


def _infer_patient_id(encounter_id: str, explicit_patient_id: Optional[str]) -> str:
    if explicit_patient_id:
        return explicit_patient_id
    m = re.search(r"(P\d{3,6}|PAT\d{3,6})", encounter_id)
    if m:
        return m.group(1)
    return encounter_id


@router.post("/conversation/message", response_model=ConversationMessageResponse)
async def handle_conversation_message(req: ConversationMessageRequest):
    """
    Adaptive Gemini Conversation Turn Endpoint.
    1. Runs deterministic Red-Flag safety check first.
    2. Loads current clinical state & interaction history for encounter.
    3. Sends prompt + parameters to Gemini API (or context-aware clinical NLP fallback).
    4. Updates persistent backend clinical state & history.
    5. Returns next question, quick options, and updated clinical state.
    """
    encounter_id = req.encounter_id
    patient_id = _infer_patient_id(encounter_id, req.patient_id)

    # 1. Fetch current clinical state from database
    history_record = db.clinical_histories.find_one({"encounterId": encounter_id})
    current_clinical_state = (
        dict(history_record.get("data") or history_record.get("extractedFields") or {})
        if history_record
        else {
            "chiefComplaint": None,
            "onset": None,
            "duration": None,
            "location": None,
            "character": None,
            "severity": None,
            "aggravatingFactors": [],
            "relievingFactors": [],
            "associatedSymptoms": [],
            "medications": [],
            "allergies": [],
            "agni": None,
            "prakriti": None,
            "koshtha": None,
        }
    )

    # 2. Deterministic Red-Flag Safety Check before LLM
    safety_eval = safety_layer.evaluate(req.message)
    if safety_eval.triggered:
        db.audit_logs.insert_one({
            "eventType": "RED_FLAG_EMERGENCY_TRIGGERED",
            "patientId": patient_id,
            "encounterId": encounter_id,
            "reasons": safety_eval.reasons,
            "timestamp": datetime.now().isoformat(),
        })
        alert_q = (
            "அவசர மருத்துவ அறிகுறி கண்டறியப்பட்டது. உடனடியாக மருத்துவமனை அவசர உதவி குழுவை அணுகவும்."
            if req.language == "ta"
            else "आपातकालीन लक्षण पाए गए हैं। कृपया तुरंत अस्पताल ट्राइएज स्टाफ को सूचित करें।"
            if req.language == "hi"
            else "Potential emergency symptom detected. Please alert hospital triage staff immediately."
        )
        return ConversationMessageResponse(
            encounter_id=encounter_id,
            question=alert_q,
            target_parameter=None,
            clinical_state=current_clinical_state,
            quick_options=[],
            status="RED_FLAG",
            red_flags=safety_eval.reasons,
            ai_provider="safety-guardrail",
        )

    # 3. Fetch conversation history
    conv_record = db.conversations.find_one({"encounterId": encounter_id})
    messages = list(conv_record.get("messages", [])) if conv_record else []

    # 4. Call Google Gemini API (with semantic-validated fallback)
    gemini_resp, used_live_llm = await gemini_service.generate_conversation_turn(
        encounter_id=encounter_id,
        patient_message=req.message,
        current_clinical_state=current_clinical_state,
        conversation_history=messages,
        mode=req.mode,
        language=req.language,
    )

    # 5. Merge extracted clinical updates
    updates_dict = gemini_resp.clinical_updates.model_dump(exclude_none=True)
    for k, v in updates_dict.items():
        if isinstance(v, list):
            if v:
                existing = current_clinical_state.get(k) or []
                if isinstance(existing, str):
                    existing = [existing] if existing else []
                current_clinical_state[k] = list(dict.fromkeys(existing + v))
        elif v is not None:
            current_clinical_state[k] = v

    # 6. Persist updated clinical state
    is_complete = gemini_resp.status == "COMPLETE"
    now_iso = datetime.now().isoformat()
    db.clinical_histories.update_one(
        {"encounterId": encounter_id},
        {
            "$set": {
                "encounterId": encounter_id,
                "patientId": patient_id,
                "mode": req.mode,
                "language": req.language,
                "data": current_clinical_state,
                "extractedFields": current_clinical_state,
                "isComplete": is_complete,
                "status": gemini_resp.status,
                "lastUpdated": now_iso,
                "updatedAt": now_iso,
            }
        },
        upsert=True,
    )

    # 7. Save message history (preserving target_parameter for multi-turn state)
    user_msg = {"sender": "patient", "text": req.message, "timestamp": now_iso}
    ai_msg = {
        "sender": "ai",
        "text": gemini_resp.next_question or ("Intake complete." if is_complete else "Safety alert triggered."),
        "target_parameter": gemini_resp.target_parameter,
        "timestamp": now_iso,
        "quick_options": gemini_resp.quick_options,
    }
    messages.extend([user_msg, ai_msg])
    db.conversations.update_one(
        {"encounterId": encounter_id},
        {
            "$set": {
                "encounterId": encounter_id,
                "patientId": patient_id,
                "messages": messages,
                "updatedAt": now_iso,
            }
        },
        upsert=True,
    )

    if gemini_resp.status == "RED_FLAG":
        db.audit_logs.insert_one({
            "eventType": "RED_FLAG_EMERGENCY_TRIGGERED",
            "patientId": patient_id,
            "encounterId": encounter_id,
            "reasons": gemini_resp.red_flags,
            "timestamp": now_iso,
        })

    return ConversationMessageResponse(
        encounter_id=encounter_id,
        question=gemini_resp.next_question,
        target_parameter=gemini_resp.target_parameter,
        clinical_state=current_clinical_state,
        quick_options=gemini_resp.quick_options,
        status=gemini_resp.status,
        red_flags=gemini_resp.red_flags,
        ai_provider="gemini-live" if used_live_llm else "clinical-nlp-fallback",
    )


@router.post("/conversation/reset")
def reset_conversation(req: ConversationResetRequest):
    """Reset encounter conversation and clinical state cleanly."""
    deleted_histories = 0
    deleted_convs = 0
    if req.encounter_id:
        deleted_histories += db.clinical_histories.delete_many({"encounterId": req.encounter_id})
        deleted_convs += db.conversations.delete_many({"encounterId": req.encounter_id})
    if req.patient_id:
        for eid in [f"ENC-{req.patient_id}", f"ENC-VCM-{req.patient_id}"]:
            deleted_histories += db.clinical_histories.delete_many({"encounterId": eid})
            deleted_convs += db.conversations.delete_many({"encounterId": eid})
        deleted_histories += db.clinical_histories.delete_many({"patientId": req.patient_id})
        deleted_convs += db.conversations.delete_many({"patientId": req.patient_id})
    return {
        "status": "RESET_SUCCESS",
        "deletedHistories": deleted_histories,
        "deletedConversations": deleted_convs,
    }


@router.get("/health/ai")
def check_ai_health():
    """Check whether Google Gemini API is configured and reachable."""
    if gemini_service.is_configured():
        return {"gemini": "connected", "model": gemini_service.get_active_model()}
    return {
        "gemini": "not_configured",
        "model": gemini_service.get_active_model(),
        "note": "Running semantic fallback. Set GEMINI_API_KEY in backend/.env to connect live Google Gemini LLM.",
    }


@router.post("/health/ai/configure")
def configure_ai_key(req: ConfigureGeminiRequest):
    """Configure and live-verify Gemini API key on backend and persist to backend/.env."""
    ok, message = gemini_service.configure_key(req.api_key, req.model_name)
    if not ok:
        raise HTTPException(status_code=400, detail=message)
    # Also persist to backend/.env on server
    env_path = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), ".env")
    try:
        if os.path.exists(env_path):
            with open(env_path, "r", encoding="utf-8") as f:
                content = f.read()
            if "GEMINI_API_KEY=" in content:
                content = re.sub(r'GEMINI_API_KEY=.*', f'GEMINI_API_KEY="{req.api_key.strip()}"', content)
            else:
                content += f'\nGEMINI_API_KEY="{req.api_key.strip()}"\n'
            active_model = gemini_service.get_active_model()
            if active_model:
                if "GEMINI_MODEL=" in content:
                    content = re.sub(r'GEMINI_MODEL=.*', f'GEMINI_MODEL="{active_model}"', content)
                else:
                    content += f'GEMINI_MODEL="{active_model}"\n'
            with open(env_path, "w", encoding="utf-8") as f:
                f.write(content)
    except Exception:
        pass
    return {"gemini": "connected", "model": gemini_service.get_active_model(), "message": message}
