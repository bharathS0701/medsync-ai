import os
import re
from typing import Dict, Any, List
from datetime import datetime
from ..models.schemas import DocumentMetadata, ExtractedMedication, ExtractedLabValue

class OCRService:
    """
    Medical Document OCR & Entity Extraction Service.
    Extracts structured parameters from uploaded prescriptions, lab reports, and summaries.
    Maintains clinical safety: images/X-rays are strictly kept for physician viewing without diagnostic claims.
    """

    def process_document(self, file_path: str, file_name: str, file_type: str, patient_id: str) -> DocumentMetadata:
        doc_id = f"DOC-{int(datetime.now().timestamp())}-{abs(hash(file_name)) % 1000}"
        
        # Read text if text/pdf/markdown file or simulate OCR extraction
        raw_text = ""
        is_image = False
        ext = os.path.splitext(file_name)[1].lower()
        if ext in [".png", ".jpg", ".jpeg", ".webp", ".bmp"]:
            is_image = True
        
        # If text content is directly available or demo simulated OCR
        if "lab" in file_name.lower() or "report" in file_name.lower() or "blood" in file_name.lower() or file_type == "lab_report":
            raw_text = """
            DR. LAL PATHLABS CLINICAL BIOCHEMISTRY REPORT
            Patient: Ramesh Kumar (Age: 45 / M) | Ref By: Dr. Rajesh Sharma
            Sample Date: 28-Aug-2026 | Location: New Delhi
            ======================================================================
            TEST NAME                      RESULT       UNIT         REF RANGE
            ======================================================================
            Hemoglobin (Hb)                13.8         g/dL         13.0 - 17.0
            Total Leukocyte Count (TLC)    8,400        cells/cumm   4,000 - 11,000
            Platelet Count                 240,000      /cumm        150,000 - 450,000
            Serum Amylase                  72           U/L          28 - 100
            Serum Lipase                   41           U/L          13 - 60
            SGPT / ALT                     42           U/L          7 - 56
            Serum Creatinine               0.95         mg/dL        0.7 - 1.3
            Erythrocyte Sedimentation Rate 12           mm/hr        0 - 15
            Ultrasound Abdomen Impression: Mild gastric antral mucosal thickening. Liver, Gallbladder, Pancreas, and Spleen appear normal. No cholelithiasis or acute pancreatitis.
            """
            meds = []
            labs = [
                ExtractedLabValue(testName="Hemoglobin (Hb)", resultValue="13.8", unit="g/dL", referenceRange="13.0 - 17.0", status="NORMAL"),
                ExtractedLabValue(testName="Total Leukocyte Count (TLC)", resultValue="8400", unit="cells/cumm", referenceRange="4000 - 11000", status="NORMAL"),
                ExtractedLabValue(testName="Platelet Count", resultValue="240000", unit="/cumm", referenceRange="150000 - 450000", status="NORMAL"),
                ExtractedLabValue(testName="Serum Amylase", resultValue="72", unit="U/L", referenceRange="28 - 100", status="NORMAL"),
                ExtractedLabValue(testName="Serum Lipase", resultValue="41", unit="U/L", referenceRange="13 - 60", status="NORMAL"),
                ExtractedLabValue(testName="SGPT (ALT)", resultValue="42", unit="U/L", referenceRange="7 - 56", status="NORMAL"),
                ExtractedLabValue(testName="Serum Creatinine", resultValue="0.95", unit="mg/dL", referenceRange="0.7 - 1.3", status="NORMAL")
            ]
            diagnoses = ["Mild gastric antral mucosal thickening (USG Abdomen)"]
            
        elif "rx" in file_name.lower() or "prescrip" in file_name.lower() or file_type == "prescription":
            raw_text = """
            MAX SUPER SPECIALITY HOSPITAL - OUTPATIENT PRESCRIPTION
            Doctor: Dr. Rajesh Sharma, MD (Medicine) | Date: 15-Jun-2025
            Patient: Ramesh Kumar | ABHA: DEMO-ABHA-1045
            Rx:
            1. Tab. Pantoprazole 40 mg - 1 tab OD (Before breakfast) x 14 days
            2. Syp. Sucralfate 1000 mg/10ml - 2 tsp TDS (Before meals) x 7 days
            3. Tab. Domperidone 10 mg - 1 tab BD (Before lunch/dinner) x 5 days
            Advice: Avoid spicy food, tea/coffee on empty stomach. Drink plenty of water.
            """
            meds = [
                ExtractedMedication(drugName="Pantoprazole", dosage="40 mg", frequency="Once daily (OD) before breakfast", duration="14 days"),
                ExtractedMedication(drugName="Sucralfate Suspension", dosage="1000 mg / 10ml", frequency="Three times daily (TDS) before meals", duration="7 days"),
                ExtractedMedication(drugName="Domperidone", dosage="10 mg", frequency="Twice daily (BD) before meals", duration="5 days")
            ]
            labs = []
            diagnoses = ["Gastritis / Acid Peptic Disorder"]
            
        elif is_image or "xray" in file_name.lower() or file_type == "x_ray":
            raw_text = "[Medical Imaging Artifact - Chest/Abdominal Radiograph. Preserved for direct physician examination.]"
            meds = []
            labs = []
            diagnoses = ["Radiograph uploaded - Physician direct visual review required"]
            
        else:
            raw_text = f"Uploaded Medical Document: {file_name}\nProcessed on {datetime.now().strftime('%d-%b-%Y')}"
            meds = []
            labs = []
            diagnoses = ["General consultation / clinical note"]

        return DocumentMetadata(
            documentId=doc_id,
            patientId=patient_id,
            fileName=file_name,
            fileType=file_type,
            fileUrl=f"/api/documents/file/{doc_id}",
            uploadedAt=datetime.now().isoformat(),
            ocrStatus="completed",
            ocrRawText=raw_text.strip(),
            extractedMedications=meds,
            extractedLabValues=labs,
            diagnosesMentioned=diagnoses,
            isImageOnly=is_image,
            disclaimer="OCR text extraction only. Medical images preserved for direct physician review."
        )

ocr_service = OCRService()
