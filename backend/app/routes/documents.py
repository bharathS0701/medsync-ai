import os
import shutil
from fastapi import APIRouter, UploadFile, File, Form, HTTPException
from fastapi.responses import FileResponse, JSONResponse
from datetime import datetime
from typing import List, Optional
from ..core.config import settings
from ..core.database import db
from ..services.google_ocr_service import google_multimodal_ocr

router = APIRouter(prefix="/documents", tags=["Medical Documents & OCR"])

@router.post("/upload")
async def upload_document(
    file: UploadFile = File(...),
    patientId: str = Form(...),
    fileType: str = Form("lab_report")  # prescription, lab_report, discharge_summary, x_ray, other
):
    """Upload a medical file, run Google Multimodal OCR text extraction & extract clinical entities."""
    filename = file.filename or "medical_document.pdf"
    file_path = os.path.join(settings.UPLOAD_DIR, f"{patientId}_{int(datetime.now().timestamp())}_{filename}")
    
    # Save uploaded file
    with open(file_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)
        
    # Process with Google Multimodal OCR service
    doc_metadata = google_multimodal_ocr.process_document(
        file_path=file_path,
        file_name=filename,
        file_type=fileType,
        patient_id=patientId
    )
    
    # Enhance and tabulate OCR text using Ollama / LLM pipeline
    from ..services.document_enhancer import improve_and_tabulate_ocr
    try:
        enhanced_data = improve_and_tabulate_ocr(doc_metadata.ocrRawText)
        if enhanced_data.get("medications") and not doc_metadata.extractedMedications:
            from ..models.schemas import ExtractedMedication
            doc_metadata.extractedMedications = [
                ExtractedMedication(
                    drugName=m.get("medication", "Medication"),
                    dosage=m.get("dosage", ""),
                    frequency=m.get("frequency", ""),
                    duration=m.get("duration", "")
                )
                for m in enhanced_data["medications"]
            ]
    except Exception as enh_err:
        pass
    
    doc_dict = doc_metadata.model_dump()
    doc_dict["localFilePath"] = file_path
    
    # Store in documents collection
    db.documents.insert_one(doc_dict)
    
    # Audit log
    db.audit_logs.insert_one({
        "eventType": "DOCUMENT_UPLOADED",
        "patientId": patientId,
        "documentId": doc_dict["documentId"],
        "fileName": filename,
        "fileType": fileType,
        "timestamp": datetime.now().isoformat(),
        "details": f"Document {filename} uploaded and OCR parsed"
    })
    
    return doc_metadata

@router.get("/{patient_id}")
def get_patient_documents(patient_id: str):
    """Retrieve all uploaded documents for a patient."""
    docs = db.documents.find({"patientId": patient_id})
    return docs

@router.get("/file/{document_id}")
def get_document_file(document_id: str):
    """Serve the original uploaded file or simulated template."""
    doc = db.documents.find_one({"documentId": document_id})
    if doc and doc.get("localFilePath") and os.path.exists(doc["localFilePath"]):
        return FileResponse(doc["localFilePath"])
        
    return JSONResponse(
        status_code=200,
        content={"message": "Document record active in sandbox", "documentId": document_id}
    )

@router.get("/detail/{document_id}")
def get_document_detail(document_id: str):
    """Retrieve full details of a specific document."""
    doc = db.documents.find_one({"documentId": document_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    return doc

@router.put("/{document_id}/verify")
def verify_document_ocr(document_id: str, payload: Optional[dict] = None):
    """Mark an OCR document as manually verified by the physician."""
    doc = db.documents.find_one({"documentId": document_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    
    update_data = {
        "verificationStatus": "verified",
        "verifiedAt": datetime.now().isoformat()
    }
    if payload and "corrections" in payload:
        update_data["verifiedData"] = payload["corrections"]

    db.documents.update_one(
        {"documentId": document_id},
        {"$set": update_data}
    )
    return {"status": "VERIFIED", "documentId": document_id}

@router.delete("/{document_id}")
def delete_document(document_id: str):
    """Delete an uploaded document."""
    doc = db.documents.find_one({"documentId": document_id})
    if doc:
        if doc.get("localFilePath") and os.path.exists(doc["localFilePath"]):
            try:
                os.remove(doc["localFilePath"])
            except Exception:
                pass
        db.documents.delete_one({"documentId": document_id})
        return {"status": "DELETED", "documentId": document_id}
    raise HTTPException(status_code=404, detail="Document not found")
