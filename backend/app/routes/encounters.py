from fastapi import APIRouter, HTTPException, Body
from datetime import datetime
from typing import Dict, Any, List, Optional
from pydantic import BaseModel
from ..core.database import db
from ..ai.conversation_manager import conversation_manager
from ..services.ai_service import ai_service

router = APIRouter(prefix="/encounters", tags=["Encounters & Adaptive AI Conversation"])

class CreateEncounterRequest(BaseModel):
    patientId: str = "P1045"
    patientName: str = "Demo Patient"
    abhaNumber: str = "DEMO-ABHA-1045"
    department: str = "General Medicine"
    mode: str = "allopathy"

class EncounterMessageRequest(BaseModel):
    message: str
    inputType: str = "text"
    mode: str = "allopathy"
    language: str = "en"

class UpdateHistoryRequest(BaseModel):
    data: Dict[str, Any]

@router.post("")
def create_encounter(req: CreateEncounterRequest):
    """Create a new clinical encounter."""
    count = db.encounters.count_documents({})
    token_num = str(240 + count + 1)
    encounter_id = f"ENC-{req.patientId}-{int(datetime.now().timestamp())}"

    encounter_doc = {
        "encounterId": encounter_id,
        "tokenNumber": token_num,
        "patientId": req.patientId,
        "patientName": req.patientName,
        "abhaNumber": req.abhaNumber,
        "department": req.department,
        "status": "IN_PROGRESS",
        "mode": req.mode,
        "chiefComplaintSummary": "Pending intake",
        "intakeCompleted": False,
        "accessStatus": "NOT_REQUESTED",
        "createdAt": datetime.now().isoformat()
    }
    db.encounters.insert_one(encounter_doc)
    return encounter_doc

@router.get("/{encounter_id}")
def get_encounter(encounter_id: str):
    """Get encounter status and metadata."""
    encounter = db.encounters.find_one({"encounterId": encounter_id}) or \
                db.encounters.find_one({"patientId": encounter_id})
    if not encounter:
        raise HTTPException(status_code=404, detail="Encounter not found")
    return encounter

@router.post("/{encounter_id}/message")
async def send_encounter_message(encounter_id: str, req: EncounterMessageRequest):
    """
    Adaptive Gemini Conversation Turn:
    Sends patient message + backend clinical state + parameters to Gemini.
    """
    encounter = db.encounters.find_one({"encounterId": encounter_id})
    patient_id = encounter.get("patientId") if encounter else encounter_id

    result = await conversation_manager.process_turn(
        encounter_id=encounter_id,
        patient_id=patient_id,
        patient_input=req.message,
        mode=req.mode,
        language=req.language,
        input_type=req.inputType
    )

    if result.get("isComplete"):
        db.encounters.update_one(
            {"encounterId": encounter_id},
            {"$set": {
                "status": "COMPLETED",
                "intakeCompleted": True,
                "chiefComplaintSummary": f"{result['clinicalState'].get('chiefComplaint', 'Intake Complete')} ({result['clinicalState'].get('duration', 'Acute')})"
            }}
        )

    return result

@router.post("/{encounter_id}/complete")
def complete_encounter(encounter_id: str):
    """Finalize an encounter."""
    db.encounters.update_one(
        {"encounterId": encounter_id},
        {"$set": {"status": "COMPLETED", "intakeCompleted": True}}
    )
    return {"status": "SUCCESS", "encounterId": encounter_id}

@router.get("/{encounter_id}/history")
def get_encounter_history(encounter_id: str):
    """Retrieve structured clinical history for encounter."""
    state = conversation_manager.get_clinical_state(encounter_id)
    return {
        "encounterId": encounter_id,
        "clinicalState": state,
        "isComplete": True
    }

@router.put("/{encounter_id}/history")
def update_encounter_history(encounter_id: str, req: UpdateHistoryRequest):
    """Doctor or patient edit/verify structured clinical state."""
    encounter = db.encounters.find_one({"encounterId": encounter_id})
    patient_id = encounter.get("patientId") if encounter else encounter_id

    conversation_manager.save_clinical_state(encounter_id, patient_id, req.data, is_complete=True)
    return {
        "status": "UPDATED",
        "encounterId": encounter_id,
        "clinicalState": req.data
    }

@router.post("/{encounter_id}/summary")
def generate_encounter_summary(encounter_id: str, payload: Optional[Dict[str, Any]] = Body(None)):
    """Generate or update structured physician summary."""
    encounter = db.encounters.find_one({"encounterId": encounter_id})
    patient_id = encounter.get("patientId") if encounter else encounter_id
    patient = db.patients.find_one({"patientId": patient_id}) or {}
    state = conversation_manager.get_clinical_state(encounter_id)

    summary_data = ai_service.generate_clinical_summary(
        fields=state,
        patient_info=patient,
        documents=[],
        authorized_records=[],
        mode=encounter.get("mode", "allopathy") if encounter else "allopathy"
    )

    summary_doc = {
        "summaryId": f"SUM-{encounter_id}",
        "encounterId": encounter_id,
        "patientId": patient_id,
        "patientName": encounter.get("patientName", patient.get("name", "Demo Patient")),
        "abhaNumber": encounter.get("abhaNumber", patient.get("abhaNumber", "DEMO-ABHA-1045")),
        "generatedAt": datetime.now().isoformat(),
        "verifiedByDoctor": False,
        "doctorNotes": None,
        **summary_data
    }
    db.summaries.update_one({"encounterId": encounter_id}, {"$set": summary_doc}, upsert=True)
    return summary_doc

@router.get("/{encounter_id}/summary")
def get_encounter_summary(encounter_id: str):
    """Fetch structured summary."""
    summary = db.summaries.find_one({"encounterId": encounter_id}) or \
              db.summaries.find_one({"patientId": encounter_id})
    if not summary:
        return generate_encounter_summary(encounter_id)
    return summary
