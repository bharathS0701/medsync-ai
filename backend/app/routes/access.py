from fastapi import APIRouter, HTTPException
from datetime import datetime
from typing import Dict, Any, Optional
from ..models.schemas import AccessRequestCreate, AccessRespondRequest, AccessStatusResponse
from ..core.database import db

router = APIRouter(prefix="/access", tags=["Doctor Patient Access Control"])

@router.post("/request")
def doctor_request_access(req: AccessRequestCreate):
    """Doctor initiates access request for a specific patient/encounter."""
    request_id = f"ACC-{int(datetime.now().timestamp())}"
    doctor = db.users.find_one({"userId": req.doctorId}) or {
        "name": "Dr. Rajesh Sharma",
        "department": "General Medicine"
    }
    
    access_doc = {
        "requestId": request_id,
        "encounterId": req.encounterId,
        "doctorId": req.doctorId,
        "doctorName": doctor.get("name", "Dr. Rajesh Sharma"),
        "doctorDepartment": doctor.get("department", "General Medicine"),
        "patientId": req.patientId,
        "status": "REQUESTED",
        "purpose": req.purpose,
        "requestedAt": datetime.now().isoformat(),
        "respondedAt": None
    }
    
    db.access_requests.update_one({"patientId": req.patientId}, {"$set": access_doc}, upsert=True)
    db.encounters.update_one({"patientId": req.patientId}, {"$set": {"accessStatus": "REQUESTED"}})
    
    # Audit log
    db.audit_logs.insert_one({
        "eventType": "ACCESS_REQUESTED",
        "doctorId": req.doctorId,
        "doctorName": doctor.get("name"),
        "patientId": req.patientId,
        "timestamp": datetime.now().isoformat(),
        "details": f"Doctor {doctor.get('name')} requested access to Patient {req.patientId}"
    })
    
    return access_doc

@router.post("/respond")
def patient_respond_access(req: AccessRespondRequest):
    """Patient grants (Allow) or denies (Deny) access."""
    current = db.access_requests.find_one({"patientId": req.patientId})
    if not current:
        raise HTTPException(status_code=404, detail="No active access request for this patient")
        
    status = "APPROVED" if req.status.upper() == "APPROVED" else "DENIED"
    
    db.access_requests.update_one(
        {"patientId": req.patientId},
        {"$set": {
            "status": status,
            "respondedAt": datetime.now().isoformat()
        }}
    )
    
    db.encounters.update_one(
        {"patientId": req.patientId},
        {"$set": {"accessStatus": status}}
    )
    
    db.audit_logs.insert_one({
        "eventType": f"ACCESS_{status}",
        "patientId": req.patientId,
        "doctorId": current.get("doctorId"),
        "timestamp": datetime.now().isoformat(),
        "details": f"Patient {req.patientId} {status.lower()} doctor access request"
    })
    
    return {"status": status, "patientId": req.patientId, "requestId": current.get("requestId")}

@router.get("/status/{patient_id}")
def get_access_status(patient_id: str):
    """Get active access request status for patient or doctor screen polling."""
    acc = db.access_requests.find_one({"patientId": patient_id})
    if not acc:
        return {
            "requestId": "",
            "encounterId": "E2026-001",
            "doctorId": "DOC-001",
            "doctorName": "Dr. Rajesh Sharma",
            "doctorDepartment": "General Medicine",
            "patientId": patient_id,
            "status": "NOT_REQUESTED",
            "requestedAt": None,
            "respondedAt": None
        }
    return acc
