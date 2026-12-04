import json
import os
import sys
from datetime import datetime

# Set up paths
backend_dir = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, backend_dir)

from app.core.database import db

def ingest_all_patients_v2(json_path: str, max_records: int = 500):
    print(f"Loading enriched patient dataset v2 from: {json_path}")
    if not os.path.exists(json_path):
        print(f"Error: File not found at {json_path}")
        return False

    records = []
    # Check if NDJSON or JSON array
    if json_path.endswith('.ndjson'):
        with open(json_path, 'r', encoding='utf-8') as f:
            for line in f:
                line = line.strip()
                if line:
                    records.append(json.loads(line))
    else:
        with open(json_path, 'r', encoding='utf-8') as f:
            records = json.load(f)

    total = len(records)
    to_process = records[:max_records] if max_records else records
    print(f"Found {total} records. Ingesting {len(to_process)} records into MedSync...")

    ingested_count = 0
    encounters_created = 0
    docs_created = 0

    for idx, item in enumerate(to_process):
        p_id = item.get("_id", f"PAT{idx+1:05d}")
        p_type = item.get("patient_type", "ordinary") # "ayurveda" or "ordinary"
        p_info = item.get("personal_info", {})
        m_rep = item.get("medical_report", {})
        lifestyle = item.get("lifestyle", {})
        ayush = item.get("ayurveda_assessment", {})
        detailed_rep = item.get("detailed_medical_reports")
        abha_id = item.get("abha_id", f"ABHA-{p_id}")
        
        first_name = p_info.get("first_name", "Patient")
        last_name = p_info.get("last_name", "")
        full_name = f"{first_name} {last_name}".strip()
        gender = p_info.get("gender", "Other")
        age = p_info.get("age", 40)
        phone = p_info.get("phone", "+91 98000 00000")
        email = p_info.get("email", "")
        addr = p_info.get("address", {})
        city = addr.get("city", "Delhi")
        state = addr.get("state", "Delhi")
        is_ayush_patient = (p_type == "ayurveda" or bool(ayush))
        
        # 1. Save Patient Record
        patient_doc = {
            "patientId": p_id,
            "abhaNumber": abha_id,
            "abhaAddress": f"{first_name.lower()}.{p_id.lower()}@abdm",
            "name": full_name,
            "gender": gender,
            "age": age,
            "phone": phone,
            "email": email,
            "city": city,
            "state": state,
            "bloodType": p_info.get("blood_type", "O+"),
            "language": "en",
            "mode": "ayush" if is_ayush_patient else "allopathy",
            "patientType": p_type,
            "verified": True,
            "rawDatasetItem": item,
            "updatedAt": datetime.now().isoformat()
        }
        db.patients.update_one({"patientId": p_id}, {"$set": patient_doc}, upsert=True)
        
        # 2. Extract Medical History & Medications
        diagnoses = [d.get("condition") for d in m_rep.get("diagnoses", []) if d.get("condition")]
        meds = [f"{m.get('name')} {m.get('dosage', '')} ({m.get('frequency', '')})".strip() for m in m_rep.get("medications", [])]
        allergies = m_rep.get("allergies", [])
        
        # Extract visit history for Chief Complaint or recent visit
        visits = m_rep.get("visit_history", [])
        recent_visit = visits[-1] if visits else {}
        dept = "Kayachikitsa / AYUSH" if is_ayush_patient else recent_visit.get("department", "General Medicine")
        reason = recent_visit.get("reason") or ayush.get("chief_complaint") or ("Ayurvedic Constitutional Evaluation" if is_ayush_patient else "Clinical Evaluation")
        
        # 3. Create Encounter in Queue
        token_no = str(100 + idx + 1)
        encounter_id = f"ENC-{p_id}"
        
        encounter_doc = {
            "encounterId": encounter_id,
            "tokenNumber": token_no,
            "patientId": p_id,
            "patientName": full_name,
            "abhaNumber": abha_id,
            "department": dept,
            "doctorAssigned": "DOC-002" if is_ayush_patient else "DOC-001",
            "status": "WAITING_FOR_CONSULTATION",
            "mode": "ayush" if is_ayush_patient else "allopathy",
            "chiefComplaintSummary": f"{reason} ({dept})",
            "intakeCompleted": True,
            "accessStatus": "NOT_REQUESTED",
            "createdAt": datetime.now().isoformat()
        }
        db.encounters.update_one({"encounterId": encounter_id}, {"$set": encounter_doc}, upsert=True)
        encounters_created += 1

        # 4. Handle Detailed Medical Reports & Scan Images if present (5 VIP Sample Patients)
        if detailed_rep:
            # Blood Panel OCR Document
            b_panel = detailed_rep.get("blood_panel", {})
            b_test = detailed_rep.get("blood_test", {})
            labs = []
            if b_test.get("hemoglobin_g_dl"):
                labs.append({"testName": "Hemoglobin (Hb)", "resultValue": str(b_test["hemoglobin_g_dl"]), "unit": "g/dL", "referenceRange": "13.0 - 17.0", "status": "NORMAL"})
            if b_test.get("wbc_count_per_ul"):
                labs.append({"testName": "Total WBC Count", "resultValue": str(b_test["wbc_count_per_ul"]), "unit": "cells/uL", "referenceRange": "4000 - 11000", "status": "NORMAL"})
            if b_panel.get("fasting_glucose_mg_dl"):
                labs.append({"testName": "Fasting Blood Glucose", "resultValue": str(b_panel["fasting_glucose_mg_dl"]), "unit": "mg/dL", "referenceRange": "70 - 100", "status": "NORMAL"})
            if b_panel.get("creatinine_mg_dl"):
                labs.append({"testName": "Serum Creatinine", "resultValue": str(b_panel["creatinine_mg_dl"]), "unit": "mg/dL", "referenceRange": "0.7 - 1.3", "status": "NORMAL"})
            if b_panel.get("alt_sgpt_u_l"):
                labs.append({"testName": "SGPT (ALT)", "resultValue": str(b_panel["alt_sgpt_u_l"]), "unit": "U/L", "referenceRange": "7 - 56", "status": "NORMAL"})

            if labs:
                doc_id = f"DOC-{p_id}-LAB"
                db.documents.update_one(
                    {"documentId": doc_id},
                    {"$set": {
                        "documentId": doc_id,
                        "patientId": p_id,
                        "fileName": f"{p_id}_Comprehensive_Blood_Panel.pdf",
                        "fileType": "lab_report",
                        "fileUrl": f"/api/documents/file/{doc_id}",
                        "uploadedAt": b_panel.get("date", datetime.now().isoformat()),
                        "ocrStatus": "completed",
                        "ocrRawText": f"CLINICAL LABORATORY REPORT - {full_name}\n" + "\n".join([f"{l['testName']}: {l['resultValue']} {l['unit']} (Ref: {l['referenceRange']})" for l in labs]),
                        "extractedMedications": [],
                        "extractedLabValues": labs,
                        "diagnosesMentioned": diagnoses,
                        "isImageOnly": False,
                        "disclaimer": "OCR text extraction only. Preserved for physician direct review."
                    }},
                    upsert=True
                )
                docs_created += 1

            # X-Ray Scan Document
            xray = detailed_rep.get("xray", {})
            if xray:
                x_doc_id = f"DOC-{p_id}-XRAY"
                db.documents.update_one(
                    {"documentId": x_doc_id},
                    {"$set": {
                        "documentId": x_doc_id,
                        "patientId": p_id,
                        "fileName": f"{p_id}_Chest_XRay.png",
                        "fileType": "x_ray",
                        "fileUrl": f"/images/{p_id}_xray.png",
                        "uploadedAt": xray.get("date", datetime.now().isoformat()),
                        "ocrStatus": "completed",
                        "ocrRawText": f"RADIOLOGY REPORT: {xray.get('type', 'Chest X-Ray')}\nRadiologist: {xray.get('radiologist', 'Dr. Radiologist')}\nFindings: {xray.get('findings', 'Normal lung fields.')}",
                        "extractedMedications": [],
                        "extractedLabValues": [],
                        "diagnosesMentioned": [xray.get("findings", "Chest Radiograph")],
                        "isImageOnly": True,
                        "disclaimer": "Medical image preserved for physician review. No automated imaging diagnosis performed."
                    }},
                    upsert=True
                )
                docs_created += 1

        # 5. Create Structured Clinical History
        fam_list = item.get("family_history", [])
        family_hist = ", ".join([f"{f.get('relation')}: {f.get('condition')}" for f in fam_list]) if fam_list else "Non-contributory"
        
        hpi_text = (
            f"Patient {full_name} ({age}y/{gender}) presents for {reason}. "
            f"Known medical conditions: {', '.join(diagnoses) if diagnoses else 'No major chronic conditions'}. "
            f"Current active medications: {', '.join(meds) if meds else 'None'}. "
            f"Diet: {lifestyle.get('diet_type', 'Standard')}, Sleep: {lifestyle.get('sleep_pattern') or lifestyle.get('sleep_quality', 'Normal')}, "
            f"Activity: {lifestyle.get('physical_activity_level') or lifestyle.get('exercise_habits', 'Moderate')}."
        )

        ayush_params = None
        if is_ayush_patient and ayush:
            ayush_params = {
                "Prakriti Constitution": ayush.get("prakriti_constitution") or ayush.get("prakriti", "Pitta"),
                "Vikriti / Dosha Imbalance": ayush.get("current_dosha_imbalance") or ayush.get("vikriti_current_imbalance", "Vata-Pitta"),
                "Agni Status": ayush.get("agni_status") or ayush.get("agni_digestive_fire", "Sama Agni"),
                "Nadi (Pulse)": ayush.get("nadi_pariksha_finding") or ayush.get("nadi_pulse_exam", "Normal"),
                "Jihva (Tongue)": ayush.get("jihva_pariksha_finding") or ayush.get("jihva_tongue_exam", "Clean"),
                "Rasa Preference": ayush.get("rasa_preference", "Madhura / Tikta"),
                "Diet Pattern": lifestyle.get("diet_type", "Vegetarian"),
                "Recommended Treatments": ayush.get("recommended_treatments", "Pathya Ahara, Dinacharya")
            }

        history_doc = {
            "patientId": p_id,
            "encounterId": encounter_id,
            "mode": "ayush" if is_ayush_patient else "allopathy",
            "language": "en",
            "extractedFields": {
                "chiefComplaint": reason,
                "duration": "Reported on intake",
                "location": "Primary department region",
                "severity": "Moderate",
                "character": "Clinical presentation",
                "associatedSymptoms": diagnoses,
                "pastMedicalHistory": diagnoses,
                "pastSurgicalHistory": ["None reported"],
                "medications": meds,
                "allergies": allergies,
                "familyHistory": family_hist,
                "personalHistory": f"Diet: {lifestyle.get('diet_type', '')}, Stress: {lifestyle.get('stress_level', '')}",
                "prakriti": ayush.get("prakriti_constitution"),
                "agni": ayush.get("agni_status") or ayush.get("agni_digestive_fire")
            },
            "isComplete": True,
            "updatedAt": datetime.now().isoformat()
        }

        # 6. Pre-generate Intake Summary
        summary_doc = {
            "summaryId": f"SUM-{p_id}",
            "patientId": p_id,
            "encounterId": encounter_id,
            "patientName": full_name,
            "abhaNumber": abha_id,
            "mode": "ayush" if is_ayush_patient else "allopathy",
            "generatedAt": datetime.now().isoformat(),
            "verifiedByDoctor": False,
            "doctorNotes": None,
            "disclaimer": "AI-ASSISTED INTAKE — PHYSICIAN VERIFICATION REQUIRED. The AI does not diagnose, prescribe, or provide medical advice.",
            "chiefComplaint": reason,
            "historyOfPresentIllness": hpi_text,
            "duration": "Active Clinical Encounter",
            "location": dept,
            "severity": "Moderate",
            "pastMedicalHistory": diagnoses,
            "pastSurgicalHistory": ["None reported"],
            "currentMedications": meds,
            "knownAllergies": allergies or ["No known drug allergies (NKDA)"],
            "familyHistory": family_hist,
            "personalHistory": f"Diet: {lifestyle.get('diet_type')}, Sleep: {lifestyle.get('sleep_quality') or lifestyle.get('sleep_pattern')}",
            "reviewOfSystems": "Cardiovascular & Respiratory systems stable. Normal neurological findings.",
            "ayushParameters": ayush_params,
            "uploadedDocumentsSummary": [],
            "authorizedRecordsSummary": []
        }

        db.patients.update_one({"patientId": p_id}, {"$set": patient_doc}, upsert=True, save=False)
        db.encounters.update_one({"encounterId": encounter_id}, {"$set": encounter_doc}, upsert=True, save=False)
        db.clinical_histories.update_one({"patientId": p_id}, {"$set": history_doc}, upsert=True, save=False)
        db.summaries.update_one({"patientId": p_id}, {"$set": summary_doc}, upsert=True, save=False)
        ingested_count += 1

    # Commit all collections to disk in one fast batch
    db.patients.commit()
    db.encounters.commit()
    db.documents.commit()
    db.clinical_histories.commit()
    db.summaries.commit()

    print(f"SUCCESS: Ingested all {ingested_count} patient profiles, {encounters_created} OPD encounters, and {docs_created} diagnostic documents!")
    return True

if __name__ == "__main__":
    dataset_ndjson = r"C:\Users\DELL\Downloads\patients_final.ndjson"
    if not os.path.exists(dataset_ndjson):
        dataset_ndjson = r"C:\Users\DELL\.gemini\antigravity\scratch\medsync\backend\dataset_v2\patient_dataset_v2\patients_final.ndjson"
    ingest_all_patients_v2(dataset_ndjson, max_records=500)
