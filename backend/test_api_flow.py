import sys
import io

if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8')

from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)

def test_full_pipeline():
    print("==================================================")
    print("  RUNNING MEDSYNC BACKEND END-TO-END TEST SUITE   ")
    print("==================================================")

    # 1. Health check & Root
    res = client.get("/")
    assert res.status_code == 200, f"Root failed: {res.text}"
    print("✓ Root & Health check passed")

    # 2. ABHA Authentication
    auth_res = client.post("/api/auth/patient", json={
        "abhaNumber": "DEMO-ABHA-1045",
        "language": "en",
        "mode": "allopathy"
    })
    assert auth_res.status_code == 200, f"Auth failed: {auth_res.text}"
    auth_data = auth_res.json()
    assert auth_data["patientId"] == "P1045"
    assert auth_data["name"] == "Ramesh Kumar"
    assert auth_data["isMock"] is True
    print(f"✓ ABHA Verification passed: {auth_data['name']} ({auth_data['abhaNumber']})")

    # 3. Patient Consent Recording
    consent_res = client.post("/api/consent", json={
        "patientId": "P1045",
        "purpose": "Pre-consultation clinical intake",
        "accepted": True,
        "expiryHours": 24
    })
    assert consent_res.status_code == 200
    assert consent_res.json()["status"] == "GRANTED"
    print("✓ Patient Consent Recording passed")

    # 4. Clinical History Initial Question
    init_res = client.get("/api/history/initial?mode=allopathy&language=en")
    assert init_res.status_code == 200
    assert len(init_res.json()["touchOptions"]) > 0
    print("✓ History Initial Question & Touch Chips passed")

    # 5. Multimodal Clinical Turn 1: Chief Complaint & Duration
    turn1_res = client.post("/api/history/respond", json={
        "patientId": "P1045",
        "encounterId": "E2026-001",
        "mode": "allopathy",
        "language": "en",
        "patientInput": "I have stomach pain for three days",
        "inputType": "voice",
        "currentStep": 1,
        "conversationHistory": [],
        "existingFields": {}
    })
    assert turn1_res.status_code == 200
    turn1_data = turn1_res.json()
    assert turn1_data["extractedFields"]["chiefComplaint"] is not None
    assert "3 days" in turn1_data["extractedFields"]["duration"]
    print(f"✓ Turn 1 (Chief Complaint & Duration): Extracted {turn1_data['extractedFields']['chiefComplaint']} | Next Q: {turn1_data['nextQuestion'][:40]}...")

    # 6. Clinical Turn 2: Location
    turn2_res = client.post("/api/history/respond", json={
        "patientId": "P1045",
        "encounterId": "E2026-001",
        "mode": "allopathy",
        "language": "en",
        "patientInput": "Upper abdomen",
        "inputType": "touch",
        "currentStep": 2,
        "conversationHistory": [],
        "existingFields": turn1_data["extractedFields"]
    })
    assert turn2_res.status_code == 200
    turn2_data = turn2_res.json()
    assert "Upper abdomen" in turn2_data["extractedFields"]["location"]
    print(f"✓ Turn 2 (Location): Extracted {turn2_data['extractedFields']['location']}")

    # 7. Red-Flag Emergency Safety Rule Test
    emergency_res = client.post("/api/history/respond", json={
        "patientId": "P1045",
        "encounterId": "E2026-001",
        "mode": "allopathy",
        "language": "en",
        "patientInput": "I have sudden severe crushing chest pain radiating to my left arm",
        "inputType": "text",
        "currentStep": 3,
        "conversationHistory": [],
        "existingFields": turn2_data["extractedFields"]
    })
    assert emergency_res.status_code == 200
    emergency_data = emergency_res.json()
    assert emergency_data["redFlag"]["triggered"] is True
    assert emergency_data["redFlag"]["severity"] == "EMERGENCY"
    print(f"✓ Safety Rule (Red-Flag Emergency): Detected '{emergency_data['redFlag']['keywordsFound']}' -> Alert message verified!")

    # 8. Document Upload & OCR Test
    doc_res = client.post(
        "/api/documents/upload",
        data={"patientId": "P1045", "fileType": "lab_report"},
        files={"file": ("DrLalPathLabs_Blood_Report.pdf", b"Simulated PDF content", "application/pdf")}
    )
    assert doc_res.status_code == 200
    doc_data = doc_res.json()
    assert doc_data["ocrStatus"] == "completed"
    assert len(doc_data["extractedLabValues"]) > 0
    print(f"✓ Document OCR: Extracted {len(doc_data['extractedLabValues'])} lab tests and {len(doc_data['extractedMedications'])} meds")

    # 9. AYUSH Mode Test
    ayush_res = client.post("/api/history/respond", json={
        "patientId": "P1045",
        "encounterId": "E2026-001",
        "mode": "ayush",
        "language": "en",
        "patientInput": "I have Pitta constitution and Tikshnagni burning digestion",
        "inputType": "touch",
        "currentStep": 1,
        "conversationHistory": [],
        "existingFields": {}
    })
    assert ayush_res.status_code == 200
    ayush_data = ayush_res.json()
    assert "Pitta" in (ayush_data["extractedFields"]["prakriti"] or "")
    print(f"✓ AYUSH Mode: Extracted Prakriti: {ayush_data['extractedFields']['prakriti']} | Agni: {ayush_data['extractedFields']['agni']}")

    # 10. Generate Clinical Summary
    sum_res = client.post("/api/summary/generate", json={
        "patientId": "P1045",
        "encounterId": "E2026-001",
        "mode": "allopathy",
        "language": "en"
    })
    assert sum_res.status_code == 200
    sum_data = sum_res.json()
    assert "AI-ASSISTED INTAKE" in sum_data["disclaimer"]
    print("✓ Clinical Summary Generation passed with physician disclaimer")

    # 11. Doctor Login
    doc_login_res = client.post("/api/auth/doctor", json={
        "username": "dr.sharma",
        "password": "demo123"
    })
    assert doc_login_res.status_code == 200
    doc_user = doc_login_res.json()
    print(f"✓ Doctor Authentication passed: {doc_user['name']} ({doc_user['department']})")

    # 12. Doctor Access Request & Patient Approval Flow
    access_req_res = client.post("/api/access/request", json={
        "encounterId": "E2026-001",
        "doctorId": "DOC-001",
        "patientId": "P1045",
        "purpose": "OP Consultation Review"
    })
    assert access_req_res.status_code == 200
    req_id = access_req_res.json()["requestId"]
    print("✓ Doctor Access Request initiated")

    # Patient Approves Access
    approve_res = client.post("/api/access/respond", json={
        "requestId": req_id,
        "patientId": "P1045",
        "status": "APPROVED"
    })
    assert approve_res.status_code == 200
    assert approve_res.json()["status"] == "APPROVED"
    print("✓ Patient Access Approval verified")

    # 13. Doctor Reviews Encounter with Unlocked Records
    enc_details_res = client.get("/api/doctor/encounters/E2026-001")
    assert enc_details_res.status_code == 200
    enc_bundle = enc_details_res.json()
    assert enc_bundle["accessStatus"] == "APPROVED"
    assert enc_bundle["summary"] is not None
    assert len(enc_bundle["authorizedRecords"]) > 0
    print(f"✓ Doctor Unlocked Encounter Bundle: Access={enc_bundle['accessStatus']} | Docs={len(enc_bundle['documents'])} | ABDM Records={len(enc_bundle['authorizedRecords'])}")

    # 14. Doctor Confirms Summary
    confirm_res = client.post("/api/summary/confirm", json={
        "summaryId": sum_data["summaryId"],
        "doctorId": "DOC-001",
        "doctorName": "Dr. Rajesh Sharma",
        "verified": True,
        "editedChiefComplaint": "Acute Gastritis / Epigastric Burning Pain (3 days)",
        "clinicalNotes": "Prescribed oral PPI, advised USG abdomen correlation."
    })
    assert confirm_res.status_code == 200
    assert confirm_res.json()["status"] == "CONFIRMED"
    print("✓ Doctor Summary Verification & Clinical Notes confirmed")

    # 15. Audit Logs
    audit_res = client.get("/api/audit/logs")
    assert audit_res.status_code == 200
    logs = audit_res.json()
    assert len(logs) >= 5
    print(f"✓ Audit Trail Logging: {len(logs)} security/consent events recorded")

    print("\n==================================================")
    print("  ALL 15 END-TO-END INTEGRATION TESTS PASSED!     ")
    print("==================================================")

if __name__ == "__main__":
    test_full_pipeline()
