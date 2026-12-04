from fastapi import APIRouter, HTTPException
from datetime import datetime
from typing import Dict, Any, List
from ..models.schemas import HistoryStepRequest, HistoryStepResponse, StructuredClinicalFields, RedFlagAlert, TouchOption
from ..core.database import db
from ..ai.conversation_manager import conversation_manager
from ..services.ai_service import LOCALIZED_QUESTIONS

router = APIRouter(prefix="/history", tags=["Clinical History Intake"])

@router.get("/initial")
def get_initial_question(mode: str = "allopathy", language: str = "en"):
    """Get complaint-agnostic welcoming question and broad complaint options."""
    lang_key = language if language in LOCALIZED_QUESTIONS else "en"
    q_dict = LOCALIZED_QUESTIONS[lang_key]
    
    welcome_text = q_dict["welcome_allopathy"] if mode == "allopathy" else q_dict["welcome_ayush"]
    
    # Diverse initial complaint categories with localized labels AND values
    common_complaints = [
        {
            "label": "Leg / Knee Pain", "value": "I am having leg pain for 2 days",
            "label_hi": "पैरों / घुटने में दर्द", "value_hi": "मुझे 2 दिनों से पैर में दर्द है",
            "label_ta": "கால் / முழங்கால் வலி", "value_ta": "எனக்கு 2 நாட்களாக கால் வலி உள்ளது"
        },
        {
            "label": "Stomach Pain", "value": "I have stomach pain for three days",
            "label_hi": "पेट में दर्द", "value_hi": "मुझे 3 दिनों से पेट में दर्द है",
            "label_ta": "வயிற்று வலி", "value_ta": "எனக்கு 3 நாட்களாக வயிற்று வலி உள்ளது"
        },
        {
            "label": "Chest Discomfort", "value": "I have chest discomfort",
            "label_hi": "सीने में तकलीफ", "value_hi": "मुझे सीने में तकलीफ हो रही है",
            "label_ta": "நெஞ்சு அசௌகரியம்", "value_ta": "எனக்கு நெஞ்சில் அசௌகரியம் உள்ளது"
        },
        {
            "label": "Headache", "value": "I have a headache since yesterday",
            "label_hi": "सिरदर्द", "value_hi": "मुझे कल से सिरदर्द है",
            "label_ta": "தலைவலி", "value_ta": "எனக்கு நேற்று முதல் தலைவலி உள்ளது"
        },
        {
            "label": "Fever & Chills", "value": "I have fever since yesterday",
            "label_hi": "बुखार", "value_hi": "मुझे कल से बुखार है",
            "label_ta": "காய்ச்சல்", "value_ta": "எனக்கு நேற்று முதல் காய்ச்சல் உள்ளது"
        },
        {
            "label": "Back Pain", "value": "I have lower back pain",
            "label_hi": "कमर में दर्द", "value_hi": "मुझे कमर में दर्द है",
            "label_ta": "முதுகு வலி", "value_ta": "எனக்கு முதுகு வலி உள்ளது"
        }
    ]
    
    touch_opts = []
    for c in common_complaints:
        label = c["label"]
        val = c["value"]
        if lang_key == "hi" and "label_hi" in c:
            label = c["label_hi"]
            val = c.get("value_hi", val)
        elif lang_key == "ta" and "label_ta" in c:
            label = c["label_ta"]
            val = c.get("value_ta", val)
        touch_opts.append({"label": label, "value": val})
        
    return {
        "question": welcome_text,
        "step": 1,
        "touchOptions": touch_opts,
        "mode": mode,
        "language": language
    }

@router.post("/respond", response_model=HistoryStepResponse)
async def handle_patient_response(req: HistoryStepRequest):
    """Process patient turn, extract clinical parameters, and return next clinical question."""
    encounter_id = req.encounterId or f"ENC-{req.patientId}"
    
    result = await conversation_manager.process_turn(
        encounter_id=encounter_id,
        patient_id=req.patientId,
        patient_input=req.patientInput,
        mode=req.mode.value if hasattr(req.mode, 'value') else str(req.mode),
        language=req.language.value if hasattr(req.language, 'value') else str(req.language),
        input_type=req.inputType
    )
    
    # Format quick options as TouchOptions
    quick_opts = result.get("quickOptions", [])
    touch_options = [TouchOption(label=opt, value=opt) for opt in quick_opts]

    # Convert clinical state to StructuredClinicalFields model
    state = result.get("clinicalState", {})
    structured_fields = StructuredClinicalFields(
        chiefComplaint=state.get("chiefComplaint"),
        onset=state.get("onset"),
        duration=state.get("duration"),
        location=state.get("location"),
        character=state.get("character"),
        severity=state.get("severity"),
        timing=state.get("timing"),
        aggravatingFactors=state.get("aggravatingFactors", []),
        relievingFactors=state.get("relievingFactors", []),
        associatedSymptoms=state.get("associatedSymptoms", []),
        pastMedicalHistory=state.get("pastMedicalHistory", []),
        pastSurgicalHistory=state.get("pastSurgicalHistory", []),
        medications=state.get("medications", []),
        allergies=state.get("allergies", []),
        familyHistory=state.get("familyHistory", []),
        personalHistory=state.get("personalHistory", []),
        reviewOfSystems=state.get("reviewOfSystems", [])
    )

    red_flags = result.get("redFlags", [])
    red_flag_alert = RedFlagAlert(
        triggered=bool(red_flags),
        severity="EMERGENCY" if red_flags else "NORMAL",
        keywordsFound=red_flags,
        recommendedAction="Halt routine interview and seek emergency triage immediately." if red_flags else None
    )

    return HistoryStepResponse(
        nextQuestion=result.get("nextQuestion") or "Clinical intake completed.",
        audioPromptKey=f"q_step_{req.currentStep}",
        touchOptions=touch_options,
        extractedFields=structured_fields,
        isComplete=result.get("isComplete", False),
        redFlag=red_flag_alert,
        progressPercentage=result.get("progress", 50)
    )

@router.get("/{patient_id}")
def get_patient_history(patient_id: str):
    """Retrieve existing clinical history."""
    encounter = db.encounters.find_one({"patientId": patient_id})
    encounter_id = encounter.get("encounterId") if encounter else f"ENC-{patient_id}"
    state = conversation_manager.get_clinical_state(encounter_id)
    return {"patientId": patient_id, "extractedFields": state, "isComplete": True}

@router.post("/reset")
def reset_history(payload: Dict[str, str]):
    """Reset history completely for fresh demo/intake run."""
    patient_id = payload.get("patientId", "P1045")
    encounter_id = payload.get("encounterId")

    if encounter_id:
        db.clinical_histories.delete_many({"encounterId": encounter_id})
        db.conversations.delete_many({"encounterId": encounter_id})

    for eid in [f"ENC-{patient_id}", f"ENC-VCM-{patient_id}"]:
        db.clinical_histories.delete_many({"encounterId": eid})
        db.conversations.delete_many({"encounterId": eid})

    db.clinical_histories.delete_many({"patientId": patient_id})
    db.conversations.delete_many({"patientId": patient_id})
    db.encounters.update_one(
        {"patientId": patient_id},
        {"$set": {
            "status": "WAITING_FOR_CONSULTATION",
            "intakeCompleted": False,
            "accessStatus": "NOT_REQUESTED",
            "chiefComplaintSummary": "Pending intake"
        }}
    )
    return {"status": "RESET_SUCCESS", "patientId": patient_id, "encounterId": encounter_id}
