from fastapi import APIRouter, HTTPException
from typing import List, Dict, Any
from ..core.database import db
from ..services.abdm_service import abdm_service

router = APIRouter(prefix="/doctor", tags=["Doctor Consultation"])

@router.get("/encounters")
def get_doctor_encounters():
    """Retrieve doctor's outpatient queue and status."""
    encounters = db.encounters.find()
    return encounters

@router.get("/encounters/{encounter_id}")
def get_encounter_details(encounter_id: str):
    """Retrieve full consultation bundle if access is approved."""
    encounter = db.encounters.find_one({"encounterId": encounter_id})
    if not encounter:
        raise HTTPException(status_code=404, detail="Encounter not found")
        
    patient_id = encounter.get("patientId")
    patient = db.patients.find_one({"patientId": patient_id}) or {}
    
    # Check access status
    access = db.access_requests.find_one({"patientId": patient_id})
    access_status = access.get("status") if access else encounter.get("accessStatus", "NOT_REQUESTED")
    
    # If approved, attach clinical summary, documents, and ABDM records
    summary = None
    documents = []
    abdm_records = []
    
    if access_status == "APPROVED":
        summary = db.summaries.find_one({"patientId": patient_id})
        documents = db.documents.find({"patientId": patient_id})
        abdm_records = abdm_service.get_authorized_records(patient_id)
        
    return {
        "encounter": encounter,
        "patient": patient,
        "accessStatus": access_status,
        "accessRequestId": access.get("requestId") if access else None,
        "summary": summary,
        "documents": documents,
        "authorizedRecords": abdm_records
    }
