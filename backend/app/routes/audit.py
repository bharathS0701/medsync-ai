from fastapi import APIRouter
from typing import List, Dict, Any
from ..core.database import db

router = APIRouter(prefix="/audit", tags=["Security & Audit Logs"])

@router.get("/logs")
def get_audit_logs(limit: int = 50):
    """Retrieve audit trail of clinical intake events and doctor access requests."""
    logs = db.audit_logs.find()
    # Sort reverse chronological
    logs.reverse()
    return logs[:limit]
