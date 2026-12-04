from fastapi import APIRouter, HTTPException
from datetime import datetime
from typing import Dict, Any, Optional
from ..models.schemas import (
    SummaryGenerateRequest,
    IntakeSummaryResponse,
    DoctorConfirmSummaryRequest,
    MedicalMode
)
from ..core.database import db
from ..services.ai_service import ai_service
from ..services.abdm_service import abdm_service

router = APIRouter(prefix="/summary", tags=["Clinical Summary"])

@router.post("/generate", response_model=IntakeSummaryResponse)
def generate_summary(req: SummaryGenerateRequest):
    """Generate structured pre-consultation clinical summary."""
    patient = db.patients.find_one({"patientId": req.patientId}) or {
        "name": "Ramesh Kumar",
        "abhaNumber": "DEMO-ABHA-1045",
        "gender": "Male",
        "age": 45
    }
    
    # Locate most recent clinical history for this encounter or patient
    history_doc = None
    if req.encounterId:
        history_doc = db.clinical_histories.find_one({"encounterId": req.encounterId})
    if not history_doc:
        candidates = (
            db.clinical_histories.find({"patientId": req.patientId})
            + db.clinical_histories.find({"encounterId": f"ENC-{req.patientId}"})
            + db.clinical_histories.find({"encounterId": f"ENC-VCM-{req.patientId}"})
        )
        if candidates:
            candidates.sort(
                key=lambda d: d.get("lastUpdated") or d.get("updatedAt") or "",
                reverse=True,
            )
            history_doc = candidates[0]

    raw_fields = (
        (history_doc.get("data") or history_doc.get("extractedFields") or {})
        if history_doc
        else {}
    )
    # Normalize list fields into readable strings where ai_service expects strings
    fields = dict(raw_fields)
    for key in ["aggravatingFactors", "relievingFactors", "familyHistory", "personalHistory", "reviewOfSystems"]:
        val = fields.get(key)
        if isinstance(val, list):
            fields[key] = ", ".join(str(x) for x in val if x) or None

    if not fields:
        fields = {
            "chiefComplaint": "Not yet reported",
            "duration": "Pending intake",
            "location": "Pending intake",
            "severity": "Not specified",
            "character": "Patient-reported",
            "aggravatingFactors": "None reported",
            "relievingFactors": "None reported",
            "associatedSymptoms": [],
        }
    
    docs = db.documents.find({"patientId": req.patientId})
    auth_records = abdm_service.get_authorized_records(req.patientId)
    
    summary_data = ai_service.generate_clinical_summary(
        fields=fields,
        patient_info=patient,
        documents=docs,
        authorized_records=auth_records,
        mode=req.mode
    )
    
    summary_id = f"SUM-{int(datetime.now().timestamp())}"
    
    doc_summaries = []
    for d in docs:
        doc_summaries.append({
            "documentId": d.get("documentId"),
            "fileName": d.get("fileName"),
            "fileType": d.get("fileType"),
            "ocrStatus": d.get("ocrStatus"),
            "extractedMedications": d.get("extractedMedications", []),
            "extractedLabValues": d.get("extractedLabValues", [])
        })
        
    auth_summaries = []
    for r in auth_records:
        auth_summaries.append({
            "recordId": r.get("recordId"),
            "type": r.get("type"),
            "title": r.get("title"),
            "facility": r.get("facility"),
            "date": r.get("date")
        })

    response_obj = IntakeSummaryResponse(
        summaryId=summary_id,
        patientId=req.patientId,
        encounterId=req.encounterId,
        patientName=patient.get("name", "Demo Patient"),
        abhaNumber=patient.get("abhaNumber", "DEMO-ABHA-1045"),
        mode=req.mode,
        generatedAt=datetime.now().isoformat(),
        verifiedByDoctor=False,
        doctorNotes=None,
        disclaimer="AI-ASSISTED INTAKE — PHYSICIAN VERIFICATION REQUIRED. The AI does not diagnose, prescribe, or provide medical advice.",
        chiefComplaint=summary_data["chiefComplaint"],
        historyOfPresentIllness=summary_data["historyOfPresentIllness"],
        duration=summary_data["duration"],
        location=summary_data["location"],
        severity=summary_data["severity"],
        pastMedicalHistory=summary_data["pastMedicalHistory"],
        pastSurgicalHistory=summary_data["pastSurgicalHistory"],
        currentMedications=summary_data["currentMedications"],
        knownAllergies=summary_data["knownAllergies"],
        familyHistory=summary_data["familyHistory"],
        personalHistory=summary_data["personalHistory"],
        reviewOfSystems=summary_data["reviewOfSystems"],
        ayushParameters=summary_data.get("ayushParameters"),
        uploadedDocumentsSummary=doc_summaries,
        authorizedRecordsSummary=auth_summaries
    )
    
    # Store in database
    db.summaries.update_one(
        {"patientId": req.patientId},
        {"$set": response_obj.model_dump()},
        upsert=True
    )
    
    return response_obj

@router.get("/{patient_id}")
def get_patient_summary(patient_id: str):
    """Fetch existing generated summary for patient."""
    summary = db.summaries.find_one({"patientId": patient_id})
    if not summary:
        # Generate on-demand if none exists yet
        return generate_summary(SummaryGenerateRequest(
            patientId=patient_id,
            encounterId="E2026-001",
            mode=MedicalMode.ALLOPATHY
        ))
    return summary

@router.post("/confirm")
def doctor_confirm_summary(req: DoctorConfirmSummaryRequest):
    """Doctor reviews, edits and confirms AI-assisted clinical summary."""
    update_fields = {
        "verifiedByDoctor": True,
        "verifiedByDoctorId": req.doctorId,
        "verifiedByDoctorName": req.doctorName,
        "verifiedAt": datetime.now().isoformat(),
        "doctorNotes": req.clinicalNotes
    }
    
    if req.editedChiefComplaint:
        update_fields["chiefComplaint"] = req.editedChiefComplaint
    if req.editedHpi:
        update_fields["historyOfPresentIllness"] = req.editedHpi
        
    db.summaries.update_one({"summaryId": req.summaryId}, {"$set": update_fields})
    
    # Update encounter status to CONSULTATION_IN_PROGRESS / READY
    db.encounters.update_one(
        {"encounterId": "E2026-001"},
        {"$set": {"status": "CONSULTATION_IN_PROGRESS"}}
    )
    
    # Audit log
    db.audit_logs.insert_one({
        "eventType": "SUMMARY_CONFIRMED",
        "doctorId": req.doctorId,
        "doctorName": req.doctorName,
        "summaryId": req.summaryId,
        "timestamp": datetime.now().isoformat(),
        "details": f"Doctor {req.doctorName} confirmed intake summary with clinical notes"
    })
    
    return {"status": "CONFIRMED", "message": "Clinical summary verified by physician"}
