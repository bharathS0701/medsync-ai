from fastapi import APIRouter, HTTPException
from typing import Dict, Any, List
from ..services.abdm_service import abdm_service

router = APIRouter(prefix="/abdm", tags=["ABDM Interoperability"])

@router.post("/verify")
def verify_abha(payload: Dict[str, str]):
    """Verify ABHA ID / Number via Mock ABDM adapter."""
    abha = payload.get("abhaNumber", "")
    if not abha:
        raise HTTPException(status_code=400, detail="ABHA number or address is required")
    return abdm_service.verify_abha(abha)

@router.get("/records/{patient_id}")
def get_authorized_records(patient_id: str):
    """Fetch authorized longitudinal records via ABDM consent flow."""
    records = abdm_service.get_authorized_records(patient_id)
    return {
        "patientId": patient_id,
        "isMockSandbox": True,
        "source": "Ayushman Bharat Digital Mission (ABDM) Gateway Mock Adapter",
        "records": records
    }

@router.post("/link")
def link_encounter(payload: Dict[str, str]):
    """Link ABHA to current hospital encounter/token."""
    abha = payload.get("abhaNumber", "")
    encounter_id = payload.get("encounterId", "E2026-001")
    token = payload.get("tokenNumber", "247")
    return abdm_service.link_encounter(abha, encounter_id, token)
