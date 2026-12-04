from fastapi import APIRouter, HTTPException
from datetime import datetime, timedelta
from typing import Dict, Any
from ..models.schemas import ConsentRequest, ConsentResponse
from ..core.database import db

router = APIRouter(prefix="/consent", tags=["Consent Management"])

@router.post("", response_model=ConsentResponse)
def record_consent(req: ConsentRequest):
    """Store patient clinical intake consent."""
    consent_id = f"CONSENT-{int(datetime.now().timestamp())}"
    expiry_time = (datetime.now() + timedelta(hours=req.expiryHours)).isoformat()
    status = "GRANTED" if req.accepted else "DENIED"
    
    consent_doc = {
        "consentId": consent_id,
        "patientId": req.patientId,
        "purpose": req.purpose,
        "accessScope": req.accessScope,
        "status": status,
        "timestamp": datetime.now().isoformat(),
        "expiry": expiry_time
    }
    
    db.consents.update_one({"patientId": req.patientId}, {"$set": consent_doc}, upsert=True)
    
    # Audit log
    db.audit_logs.insert_one({
        "eventType": f"CONSENT_{status}",
        "patientId": req.patientId,
        "consentId": consent_id,
        "timestamp": datetime.now().isoformat(),
        "details": f"Patient {req.patientId} {status.lower()} clinical intake consent"
    })
    
    return ConsentResponse(
        consentId=consent_id,
        patientId=req.patientId,
        status=status,
        timestamp=consent_doc["timestamp"],
        expiry=expiry_time,
        accessScope=req.accessScope
    )

@router.get("/{patient_id}")
def get_patient_consent(patient_id: str):
    """Fetch active consent for a patient."""
    consent = db.consents.find_one({"patientId": patient_id})
    if not consent:
        return {"patientId": patient_id, "status": "NOT_PROVIDED"}
    return consent

@router.post("/revoke")
def revoke_consent(payload: Dict[str, str]):
    """Allow patient to revoke consent."""
    patient_id = payload.get("patientId")
    if not patient_id:
        raise HTTPException(status_code=400, detail="patientId is required")
        
    db.consents.update_one({"patientId": patient_id}, {"$set": {"status": "REVOKED", "revokedAt": datetime.now().isoformat()}})
    
    # Also revoke any active doctor access
    db.access_requests.update_one({"patientId": patient_id}, {"$set": {"status": "REVOKED"}})
    
    db.audit_logs.insert_one({
        "eventType": "CONSENT_REVOKED",
        "patientId": patient_id,
        "timestamp": datetime.now().isoformat(),
        "details": f"Patient {patient_id} revoked all clinical consent"
    })
    
    return {"status": "REVOKED", "message": "Consent successfully revoked"}
