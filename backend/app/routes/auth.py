from fastapi import APIRouter, HTTPException, Depends
from datetime import datetime
from ..models.schemas import PatientAuthRequest, PatientAuthResponse, DoctorLoginRequest
from ..core.database import db
from ..core.security import verify_password, create_access_token
from ..services.abdm_service import abdm_service

router = APIRouter(prefix="/auth", tags=["Authentication"])

@router.post("/patient", response_model=PatientAuthResponse)
def patient_login(req: PatientAuthRequest):
    """Authenticate patient via ABHA Number or sandbox mock verification."""
    verified_data = abdm_service.verify_abha(req.abhaNumber)
    patient_id = verified_data["patientId"]
    
    # Save or update in database
    db.patients.update_one(
        {"patientId": patient_id},
        {"$set": {
            "patientId": patient_id,
            "abhaNumber": verified_data["abhaNumber"],
            "abhaAddress": verified_data["abhaAddress"],
            "name": verified_data["name"],
            "gender": verified_data["gender"],
            "age": verified_data["age"],
            "phone": verified_data["phone"],
            "language": req.language.value,
            "mode": req.mode.value,
            "lastLogin": datetime.now().isoformat()
        }},
        upsert=True
    )
    
    token = create_access_token({
        "sub": patient_id,
        "role": "PATIENT",
        "abha": verified_data["abhaNumber"]
    })
    
    # Record audit log
    db.audit_logs.insert_one({
        "eventType": "PATIENT_LOGIN",
        "patientId": patient_id,
        "abhaNumber": verified_data["abhaNumber"],
        "timestamp": datetime.now().isoformat(),
        "details": f"Patient logged in with ABHA {verified_data['abhaNumber']}"
    })
    
    return PatientAuthResponse(
        patientId=patient_id,
        abhaNumber=verified_data["abhaNumber"],
        abhaAddress=verified_data["abhaAddress"],
        name=verified_data["name"],
        gender=verified_data["gender"],
        age=verified_data["age"],
        phone=verified_data["phone"],
        token=token,
        message=verified_data["statusMessage"],
        isMock=True
    )

@router.post("/doctor")
def doctor_login(req: DoctorLoginRequest):
    """Authenticate hospital physician / doctor."""
    user = db.users.find_one({"username": req.username.lower().strip(), "role": "DOCTOR"})
    if not user:
        # Fallback for demo login if username is DOC-001 or dr.sharma
        if req.username.lower() in ["dr.sharma", "doc-001", "doctor", "dr.vaidya", "doc-002"]:
            user = db.users.find_one({"userId": "DOC-001" if "vaidya" not in req.username.lower() else "DOC-002"})
        
    if not user or not verify_password(req.password, user["passwordHash"]):
        raise HTTPException(status_code=401, detail="Invalid Doctor ID or password")
        
    token = create_access_token({
        "sub": user["userId"],
        "role": "DOCTOR",
        "name": user["name"],
        "dept": user["department"]
    })
    
    db.audit_logs.insert_one({
        "eventType": "DOCTOR_LOGIN",
        "doctorId": user["userId"],
        "doctorName": user["name"],
        "timestamp": datetime.now().isoformat(),
        "details": f"Doctor {user['name']} logged in"
    })
    
    return {
        "doctorId": user["userId"],
        "name": user["name"],
        "qualification": user.get("qualification", "MD"),
        "department": user["department"],
        "hospital": user.get("hospital", "Hospital"),
        "token": token
    }
