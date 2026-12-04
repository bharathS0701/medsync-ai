from fastapi import APIRouter, HTTPException
from datetime import datetime
from typing import List, Dict, Any
from ..core.database import db
from ..services.abdm_service import abdm_service

router = APIRouter(prefix="/patients", tags=["Medical Timeline"])

@router.get("/{patient_id}/timeline")
def get_patient_medical_timeline(patient_id: str):
    """
    Generate chronological medical timeline aggregating:
    1. ABDM Longitudinal Records (HIP/HIU)
    2. Uploaded Medical Documents
    3. Today's AI Clinical Intake
    """
    events = []

    # 1. Today's Current AI Intake Event
    current_intake = db.clinical_histories.find_one({"patientId": patient_id})
    if current_intake:
        data = current_intake.get("data") or current_intake.get("extractedFields") or {}
        chief = data.get("chiefComplaint", "Clinical History Intake")
        dur = data.get("duration", "")
        loc = data.get("location", "")
        summary_text = f"Patient presents with {chief}. Duration: {dur}. Location: {loc}."
        
        events.append({
            "eventId": f"TL-AI-{patient_id}",
            "date": datetime.now().strftime("%Y-%m-%d"),
            "year": "2026",
            "type": "ai_intake",
            "title": f"Current AI Intake: {chief}",
            "summary": summary_text,
            "source": "MediKiosk Adaptive Intake",
            "verificationStatus": "verified",
            "isCurrent": True,
            "badgeColor": "blue"
        })

    # 2. Uploaded Documents
    docs = db.documents.find({"patientId": patient_id})
    for d in docs:
        upload_date = d.get("uploadedAt", datetime.now().strftime("%Y-%m-%d"))[:10]
        year = upload_date[:4] if len(upload_date) >= 4 else "2025"
        f_type = d.get("fileType", "document")
        
        type_label = "Lab Report"
        if "rx" in f_type.lower() or "prescription" in f_type.lower():
            type_label = "Digital Prescription"
        elif "x_ray" in f_type.lower():
            type_label = "Radiology X-Ray Scan"

        events.append({
            "eventId": f"TL-DOC-{d.get('documentId', '1')}",
            "date": upload_date,
            "year": year,
            "type": f_type,
            "title": f"{type_label}: {d.get('fileName', 'Medical Record')}",
            "summary": d.get("ocrRawText", "Document uploaded by patient.")[:180] + "...",
            "source": "Patient Upload (OCR Parsed)",
            "documentId": d.get("documentId"),
            "verificationStatus": d.get("verificationStatus", "needs_manual_verification"),
            "isCurrent": False,
            "badgeColor": "purple"
        })

    # 3. Longitudinal ABDM Records
    abdm_recs = abdm_service.get_authorized_records(patient_id)
    for r in abdm_recs:
        r_date = r.get("date", "2025-01-01")
        year = r_date[:4] if len(r_date) >= 4 else "2025"
        events.append({
            "eventId": f"TL-ABDM-{r.get('recordId', '1')}",
            "date": r_date,
            "year": year,
            "type": r.get("type", "OP_CONSULTATION").lower(),
            "title": r.get("title", "Clinical Record"),
            "summary": f"{r.get('facility', 'Hospital')} • {r.get('diagnosis') or r.get('details') or 'Medical record'}",
            "source": r.get("source", "ABDM Interoperability"),
            "verificationStatus": "verified",
            "isCurrent": False,
            "badgeColor": "emerald"
        })

    # Sort in reverse chronological order (newest first)
    events.sort(key=lambda x: x.get("date") or "2000-01-01", reverse=True)

    return {
        "patientId": patient_id,
        "totalEvents": len(events),
        "timeline": events
    }
