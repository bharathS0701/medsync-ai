from typing import Dict, Any, List, Optional
from datetime import datetime
from ..core.database import db
from ..safety.red_flags import safety_layer
from .gemini_service import gemini_service, GeminiConversationResponse

class ConversationManager:
    """
    Manages Conversation State and Backend-Owned Clinical State for MediKiosk.
    Uses official Google Gemini LLM API for clinical intake analysis.
    """
    def __init__(self):
        pass

    def get_clinical_state(self, encounter_id: str) -> Dict[str, Any]:
        """Fetch the backend-owned clinical state for an encounter."""
        record = db.clinical_histories.find_one({"encounterId": encounter_id})
        if record and "data" in record and record["data"]:
            return record["data"]
        elif record and "extractedFields" in record and record["extractedFields"]:
            return record["extractedFields"]
        
        # Clean empty clinical state
        return {
            "chiefComplaint": None,
            "onset": None,
            "duration": None,
            "location": None,
            "character": None,
            "severity": None,
            "timing": None,
            "aggravatingFactors": [],
            "relievingFactors": [],
            "associatedSymptoms": [],
            "pastMedicalHistory": [],
            "pastSurgicalHistory": [],
            "medications": [],
            "allergies": [],
            "familyHistory": [],
            "personalHistory": [],
            "reviewOfSystems": [],
            "prakriti": None,
            "agni": None,
            "koshtha": None
        }

    def save_clinical_state(self, encounter_id: str, patient_id: str, state: Dict[str, Any], is_complete: bool = False):
        """Save updated clinical state to database."""
        db.clinical_histories.update_one(
            {"encounterId": encounter_id},
            {"$set": {
                "encounterId": encounter_id,
                "patientId": patient_id,
                "data": state,
                "extractedFields": state,
                "isComplete": is_complete,
                "lastUpdated": datetime.now().isoformat()
            }},
            upsert=True
        )

    def reset_session(self, encounter_id: str, patient_id: str):
        """Clear previous conversation and clinical state completely."""
        db.clinical_histories.delete_one({"encounterId": encounter_id})
        db.conversations.delete_one({"encounterId": encounter_id})

    async def process_turn(
        self,
        encounter_id: str,
        patient_id: str,
        patient_input: str,
        mode: str = "allopathy",
        language: str = "en",
        input_type: str = "text"
    ) -> Dict[str, Any]:
        """
        Process a patient conversational turn using Google Gemini LLM.
        """
        # 1. Deterministic Safety Check
        safety_eval = safety_layer.evaluate(patient_input)
        if safety_eval.triggered:
            db.audit_logs.insert_one({
                "eventType": "RED_FLAG_EMERGENCY_TRIGGERED",
                "patientId": patient_id,
                "encounterId": encounter_id,
                "reasons": safety_eval.reasons,
                "timestamp": datetime.now().isoformat()
            })
            
            emergency_message = (
                "அவசர மருத்துவ அறிகுறி கண்டறியப்பட்டது. உடனடியாக மருத்துவமனை அவசர உதவி குழுவை அணுகவும்."
                if language == "ta"
                else "आपातकालीन लक्षण पाए गए हैं। कृपया तुरंत अस्पताल ट्राइएज स्टाफ को सूचित करें।"
                if language == "hi"
                else "Potential emergency symptom detected. "
                "Please alert hospital/triage staff immediately for urgent medical evaluation."
            )
            return {
                "status": "red_flag",
                "nextQuestion": emergency_message,
                "quickOptions": [],
                "redFlags": safety_eval.reasons,
                "clinicalState": self.get_clinical_state(encounter_id),
                "isComplete": False,
                "progress": 100
            }

        # 2. Load Clinical State & Conversation Context
        current_clinical_state = self.get_clinical_state(encounter_id)
        
        conv_record = db.conversations.find_one({"encounterId": encounter_id})
        messages = conv_record.get("messages", []) if conv_record else []

        # 3. Call Google Gemini LLM Service
        result, _ = await gemini_service.generate_conversation_turn(
            encounter_id=encounter_id,
            patient_message=patient_input,
            current_clinical_state=current_clinical_state,
            conversation_history=messages,
            mode=mode,
            language=language
        )

        # 4. Merge Extracted Fields into Backend Clinical State
        updates_dict = result.clinical_updates.model_dump(exclude_none=True)
        for k, v in updates_dict.items():
            if isinstance(v, list):
                existing_list = current_clinical_state.get(k) or []
                current_clinical_state[k] = list(set(existing_list + v))
            elif v is not None:
                current_clinical_state[k] = v

        is_complete = (result.status == "COMPLETE")

        # 5. Persist updated clinical state
        self.save_clinical_state(encounter_id, patient_id, current_clinical_state, is_complete=is_complete)

        # 6. Save message history
        messages.append({
            "sender": "patient",
            "text": patient_input,
            "inputType": input_type,
            "timestamp": datetime.now().isoformat()
        })

        if result.next_question:
            messages.append({
                "sender": "ai",
                "text": result.next_question,
                "target_parameter": result.target_parameter,
                "quickOptions": result.quick_options,
                "timestamp": datetime.now().isoformat()
            })

        db.conversations.update_one(
            {"encounterId": encounter_id},
            {"$set": {
                "encounterId": encounter_id,
                "patientId": patient_id,
                "messages": messages,
                "lastUpdated": datetime.now().isoformat()
            }},
            upsert=True
        )

        return {
            "status": result.status.lower(),
            "nextQuestion": result.next_question,
            "targetParameter": result.target_parameter,
            "quickOptions": result.quick_options,
            "extractedFields": updates_dict,
            "clinicalState": current_clinical_state,
            "isComplete": is_complete,
            "redFlags": result.red_flags,
            "progress": 100 if is_complete else min(len(messages) * 15, 90)
        }

conversation_manager = ConversationManager()
