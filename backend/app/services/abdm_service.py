from typing import Dict, Any, List, Optional
from datetime import datetime

class ABDMService:
    """
    ABDM (Ayushman Bharat Digital Mission) Interoperability Adapter.
    In prototype/hackathon mode, this runs in MOCK_ABDM sandbox mode.
    The architecture isolates all ABDM/ABHA API calls so it can be swapped 
    with real ABDM Gateway APIs without modifying UI components.
    """
    def __init__(self, is_sandbox: bool = True):
        self.is_sandbox = is_sandbox

    def verify_abha(self, abha_input: str) -> Dict[str, Any]:
        """Verify ABHA Number or ABHA Address, with automatic lookup in ingested patients."""
        from ..core.database import db
        cleaned = abha_input.strip()
        cleaned_upper = cleaned.upper()
        
        # 1. Search in ingested patients database by ABHA ID, Patient ID, or Phone
        existing = db.patients.find_one({"abhaNumber": cleaned}) or \
                   db.patients.find_one({"patientId": cleaned_upper}) or \
                   db.patients.find_one({"phone": cleaned})
                   
        if existing:
            return {
                "verified": True,
                "patientId": existing["patientId"],
                "abhaNumber": existing["abhaNumber"],
                "abhaAddress": existing.get("abhaAddress", f"{existing['patientId'].lower()}@abdm"),
                "name": existing["name"],
                "gender": existing["gender"],
                "age": existing["age"],
                "phone": existing["phone"],
                "address": f"{existing.get('city', '')}, {existing.get('state', '')}",
                "isMock": True,
                "statusMessage": f"ABHA identity verified ({existing['name']})"
            }

        # 2. Standard Demo Fallbacks
        if "1045" in cleaned_upper or cleaned_upper == "DEMO-ABHA-1045" or "RAMESH" in cleaned_upper:
            return {
                "verified": True,
                "patientId": "P1045",
                "abhaNumber": "DEMO-ABHA-1045",
                "abhaAddress": "ramesh.kumar@abdm",
                "name": "Ramesh Kumar",
                "gender": "Male",
                "age": 45,
                "dob": "1981-05-14",
                "phone": "+91 98765 43210",
                "address": "House 42, Sector 15, New Delhi, 110001",
                "isMock": True,
                "statusMessage": "ABHA identity verified (Sandbox Demo Record)"
            }
        elif "1046" in cleaned_upper:
            return {
                "verified": True,
                "patientId": "P1046",
                "abhaNumber": "DEMO-ABHA-1046",
                "abhaAddress": "priya.sundaram@abdm",
                "name": "Priya Sundaram",
                "gender": "Female",
                "age": 34,
                "dob": "1992-11-20",
                "phone": "+91 98765 43211",
                "address": "Flat 301, Anna Nagar, Chennai, 600040",
                "isMock": True,
                "statusMessage": "ABHA identity verified (Sandbox Demo Record)"
            }
        else:
            # Generic valid ABHA generator for demo flexibility
            return {
                "verified": True,
                "patientId": f"P{abs(hash(cleaned)) % 9000 + 1000}",
                "abhaNumber": cleaned if "-" in cleaned else f"{cleaned[:4]}-{cleaned[4:8]}-{cleaned[8:]}" if len(cleaned) >= 8 else f"ABHA-{cleaned}",
                "abhaAddress": f"{cleaned.lower().replace(' ', '.')}@abdm",
                "name": "Verified Patient",
                "gender": "Male",
                "age": 40,
                "dob": "1986-01-01",
                "phone": "+91 98100 00000",
                "address": "India",
                "isMock": True,
                "statusMessage": "ABHA identity verified (Sandbox Mock Mode)"
            }

    def get_authorized_records(self, patient_id: str) -> List[Dict[str, Any]]:
        """
        Retrieve authorized health records linked via ABDM Consent Manager (HIP/HIU flow).
        Dynamically extracts from ingested patient dataset if available.
        """
        from ..core.database import db
        patient = db.patients.find_one({"patientId": patient_id})
        
        # If patient has real dataset records, generate customized ABDM records
        if patient and patient.get("rawDatasetItem"):
            item = patient["rawDatasetItem"]
            med_rep = item.get("medical_report", {})
            visits = med_rep.get("visit_history", [])
            diagnoses = med_rep.get("diagnoses", [])
            meds = med_rep.get("medications", [])
            vitals = med_rep.get("vitals_history", [])
            
            dynamic_records = []
            
            # Add Previous Visits as OP Consultation notes
            for idx, v in enumerate(visits):
                dynamic_records.append({
                    "recordId": f"ABDM-VISIT-{idx+1}",
                    "type": "OP_CONSULTATION",
                    "title": f"Previous OP Consultation ({v.get('department', 'OPD')})",
                    "facility": f"Apollo / Max Hospital ({v.get('department', 'Clinical')})",
                    "doctor": v.get("attending_doctor", "Attending Physician"),
                    "date": v.get("visit_date", "2024-01-01"),
                    "diagnosis": v.get("reason", "Consultation"),
                    "keyFindings": v.get("notes", "Clinical review completed."),
                    "source": "ABDM Interoperability (HIP: HEALTH-NETWORK-01)",
                    "isMock": True
                })

            # Add Digital Prescriptions
            if meds:
                dynamic_records.append({
                    "recordId": "ABDM-RX-001",
                    "type": "PRESCRIPTION",
                    "title": "Digital Prescription Record",
                    "facility": "Hospital Pharmacy Registry",
                    "date": meds[0].get("prescribed_date", "2024-05-14"),
                    "doctor": meds[0].get("prescribing_doctor", "OPD Doctor"),
                    "medications": [
                        {"name": m.get("name"), "dosage": m.get("dosage"), "duration": m.get("frequency")}
                        for m in meds
                    ],
                    "source": "ABDM Interoperability (HIP: MAX-DEL-04)",
                    "isMock": True
                })

            # Add Vitals / Diagnostic Panel
            if vitals:
                recent_v = vitals[-1]
                dynamic_records.append({
                    "recordId": "ABDM-VITALS-001",
                    "type": "DIAGNOSTIC_REPORT",
                    "title": "Recorded Clinical Vitals & Physiology",
                    "facility": "Clinical Diagnostic Center",
                    "date": recent_v.get("date", "2026-01-01"),
                    "tests": [
                        {"test": "Blood Pressure", "result": recent_v.get("blood_pressure", "120/80"), "refRange": "120/80 mmHg", "status": "NORMAL"},
                        {"test": "Heart Rate", "result": f"{recent_v.get('heart_rate_bpm', 72)} bpm", "refRange": "60 - 100 bpm", "status": "NORMAL"},
                        {"test": "SpO2 Oxygen Saturation", "result": f"{recent_v.get('spo2_percent', 98)} %", "refRange": "95 - 100 %", "status": "NORMAL"},
                        {"test": "Temperature", "result": f"{recent_v.get('temperature_c', 37.0)} °C", "refRange": "36.5 - 37.5 °C", "status": "NORMAL"}
                    ],
                    "source": "ABDM Interoperability (HIP: LAB-01)",
                    "isMock": True
                })

            if dynamic_records:
                return dynamic_records

        # Default Sandbox Demo Records
        return [
            {
                "recordId": "ABDM-REC-001",
                "type": "OP_CONSULTATION",
                "title": "Previous Outpatient Consultation Note",
                "facility": "AIIMS, New Delhi (Department of Gastroenterology)",
                "doctor": "Dr. V. K. Bansal, MD (Gastro)",
                "date": "2025-06-12",
                "diagnosis": "Non-Ulcer Dyspepsia (Mild Gastritis)",
                "keyFindings": "Complained of intermittent postprandial heaviness and acid reflux. Advised dietary modifications and short course PPI.",
                "source": "ABDM Interoperability (HIP: AIIMS-DEL-001)",
                "isMock": True
            },
            {
                "recordId": "ABDM-REC-002",
                "type": "PRESCRIPTION",
                "title": "Digital Prescription Record",
                "facility": "Max Super Speciality Hospital",
                "doctor": "Dr. Rajesh Sharma, MD",
                "date": "2025-06-15",
                "medications": [
                    {"name": "Tab Pantoprazole 40mg", "dosage": "1-0-0 (Before food)", "duration": "14 days"},
                    {"name": "Syrup Sucralfate 10ml", "dosage": "1-1-1 (1 hour before food)", "duration": "7 days"},
                    {"name": "Tab Domperidone 10mg", "dosage": "1-0-1 (PRN for nausea)", "duration": "5 days"}
                ],
                "source": "ABDM Interoperability (HIP: MAX-DEL-04)",
                "isMock": True
            },
            {
                "recordId": "ABDM-REC-003",
                "type": "DIAGNOSTIC_REPORT",
                "title": "Comprehensive Metabolic & Liver Panel",
                "facility": "Dr. Lal PathLabs, New Delhi",
                "date": "2025-06-14",
                "tests": [
                    {"test": "Serum Amylase", "result": "68 U/L", "refRange": "28 - 100 U/L", "status": "NORMAL"},
                    {"test": "Serum Lipase", "result": "34 U/L", "refRange": "13 - 60 U/L", "status": "NORMAL"},
                    {"test": "Total Bilirubin", "result": "0.9 mg/dL", "refRange": "0.2 - 1.2 mg/dL", "status": "NORMAL"},
                    {"test": "SGPT (ALT)", "result": "38 U/L", "refRange": "7 - 56 U/L", "status": "NORMAL"},
                    {"test": "Hemoglobin", "result": "14.2 g/dL", "refRange": "13.0 - 17.0 g/dL", "status": "NORMAL"}
                ],
                "source": "ABDM Interoperability (HIP: LALPATH-002)",
                "isMock": True
            },
            {
                "recordId": "ABDM-REC-004",
                "type": "DISCHARGE_SUMMARY",
                "title": "Daycare Endoscopy Discharge Note",
                "facility": "Fortis Escorts Heart & Gastro Institute",
                "date": "2024-09-08",
                "diagnosis": "Mild Antral Gastritis. No active ulceration or malignancy detected.",
                "source": "ABDM Interoperability (HIP: FORTIS-009)",
                "isMock": True
            },
            {
                "recordId": "ABDM-REC-005",
                "type": "IMMUNIZATION_RECORD",
                "title": "National COVID-19 & Tetanus Certificate",
                "facility": "CoWIN / ABDM Health Facility Registry",
                "date": "2024-01-10",
                "details": "Covishield (Dose 1, Dose 2, Precaution Dose completed). Tetanus Toxoid booster given.",
                "source": "ABDM Interoperability (HIP: COWIN-GOV-IN)",
                "isMock": True
            }
        ]

    def request_consent(self, patient_id: str, purpose: str, scope: List[str]) -> Dict[str, Any]:
        """Simulate creating an ABDM Consent Request Artefact."""
        return {
            "consentRequestId": f"CR-{int(datetime.now().timestamp())}",
            "patientId": patient_id,
            "purpose": purpose,
            "scope": scope,
            "status": "REQUESTED",
            "timestamp": datetime.now().isoformat(),
            "isMock": True
        }

    def link_encounter(self, abha_number: str, encounter_id: str, token_number: str) -> Dict[str, Any]:
        """Link clinical intake to hospital encounter / token."""
        return {
            "linked": True,
            "abhaNumber": abha_number,
            "encounterId": encounter_id,
            "tokenNumber": token_number,
            "linkedAt": datetime.now().isoformat()
        }

abdm_service = ABDMService(is_sandbox=True)
