import sys
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)

print("Testing 1: Root...", flush=True)
r = client.get("/")
print("Root status:", r.status_code, r.json(), flush=True)

print("Testing 2: Patient Auth...", flush=True)
r = client.post("/api/auth/patient", json={"abhaNumber": "DEMO-ABHA-1045", "language": "en", "mode": "allopathy"})
print("Auth status:", r.status_code, r.json()["name"], flush=True)

print("Testing 3: Consent...", flush=True)
r = client.post("/api/consent", json={"patientId": "P1045", "accepted": True})
print("Consent status:", r.status_code, r.json()["status"], flush=True)

print("Testing 4: History Respond...", flush=True)
r = client.post("/api/history/respond", json={
    "patientId": "P1045",
    "mode": "allopathy",
    "language": "en",
    "patientInput": "I have stomach pain for three days",
    "inputType": "voice",
    "currentStep": 1,
    "conversationHistory": [],
    "existingFields": {}
})
print("History response:", r.status_code, r.json()["extractedFields"]["chiefComplaint"], flush=True)

print("Testing 5: Emergency Red Flag...", flush=True)
r = client.post("/api/history/respond", json={
    "patientId": "P1045",
    "mode": "allopathy",
    "language": "en",
    "patientInput": "Severe crushing chest pain radiating to arm",
    "inputType": "text",
    "currentStep": 2,
    "conversationHistory": [],
    "existingFields": {}
})
print("Red flag response:", r.status_code, r.json()["redFlag"]["triggered"], flush=True)

print("Testing 6: Doctor Auth...", flush=True)
r = client.post("/api/auth/doctor", json={"username": "dr.sharma", "password": "demo123"})
print("Doctor auth:", r.status_code, r.json()["name"], flush=True)

print("Testing 7: Summary Generate...", flush=True)
r = client.post("/api/summary/generate", json={"patientId": "P1045", "encounterId": "E2026-001", "mode": "allopathy", "language": "en"})
print("Summary status:", r.status_code, r.json()["chiefComplaint"], flush=True)

print("ALL DIRECT TESTS COMPLETED SUCCESSFULLY!", flush=True)
