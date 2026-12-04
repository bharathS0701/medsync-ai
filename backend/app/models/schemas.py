from typing import Optional, List, Dict, Any, Union
from pydantic import BaseModel, Field
from datetime import datetime
from enum import Enum

class MedicalMode(str, Enum):
    ALLOPATHY = "allopathy"
    AYUSH = "ayush"

class Language(str, Enum):
    EN = "en"
    HI = "hi"
    TA = "ta"

class UserRole(str, Enum):
    PATIENT = "PATIENT"
    DOCTOR = "DOCTOR"
    ADMIN = "ADMIN"

# ==================== ABHA / Patient Schemas ====================

class PatientAuthRequest(BaseModel):
    abhaNumber: str = Field(..., example="DEMO-ABHA-1045")
    language: Language = Language.EN
    mode: MedicalMode = MedicalMode.ALLOPATHY

class PatientAuthResponse(BaseModel):
    patientId: str
    abhaNumber: str
    abhaAddress: str
    name: str
    gender: str
    age: int
    phone: str
    token: str
    message: str
    isMock: bool = True

class ConsentRequest(BaseModel):
    patientId: str
    purpose: str = "Pre-consultation clinical intake and doctor review"
    accessScope: List[str] = ["CLINICAL_INTAKE", "PREVIOUS_RECORDS", "DIAGNOSTIC_REPORTS"]
    accepted: bool
    expiryHours: int = 24

class ConsentResponse(BaseModel):
    consentId: str
    patientId: str
    status: str  # GRANTED, DENIED, REVOKED
    timestamp: str
    expiry: str
    accessScope: List[str]

# ==================== Red-Flag Safety ====================

class RedFlagAlert(BaseModel):
    triggered: bool
    severity: str = "NORMAL"  # NORMAL, EMERGENCY
    message: Optional[str] = None
    actionRequired: Optional[str] = None
    keywordsFound: List[str] = []

# ==================== Clinical History & Dialogue ====================

class ClinicalInterviewMessage(BaseModel):
    sender: str  # "ai" | "patient"
    text: str
    timestamp: Optional[str] = None
    inputType: Optional[str] = "text"  # text, voice, touch

class StructuredClinicalFields(BaseModel):
    chiefComplaint: Optional[str] = None
    duration: Optional[str] = None
    location: Optional[str] = None
    character: Optional[str] = None
    severity: Optional[str] = None  # Mild, Moderate, Severe, or 1-10
    timing: Optional[str] = None
    aggravatingFactors: Optional[Union[str, List[str]]] = None
    relievingFactors: Optional[Union[str, List[str]]] = None
    associatedSymptoms: List[str] = []
    pastMedicalHistory: List[str] = []
    pastSurgicalHistory: List[str] = []
    medications: List[str] = []
    allergies: List[str] = []
    familyHistory: Optional[Union[str, List[str]]] = None
    personalHistory: Optional[Union[str, List[str]]] = None  # Diet, Smoking, Alcohol, Sleep
    reviewOfSystems: Optional[Union[str, List[str]]] = None
    patientReportedDetails: Optional[str] = None
    
    # AYUSH Specific Parameters
    prakriti: Optional[str] = None  # Vata, Pitta, Kapha, Vata-Pitta, etc.
    vikriti: Optional[str] = None
    sara: Optional[str] = None      # Tissue excellence
    samhanana: Optional[str] = None # Body build/compactness
    pramana: Optional[str] = None   # Body proportions
    satmya: Optional[str] = None    # Adaptability / Habituation
    sattva: Optional[str] = None    # Mental strength (Pravara, Madhyama, Avara)
    aharaShakti: Optional[str] = None # Digestive capacity / Jaranashakti
    vyayamaShakti: Optional[str] = None # Physical endurance capacity
    vaya: Optional[str] = None      # Age category (Balya, Madhyama, Vriddha)
    aharaVihara: Optional[str] = None # Diet and lifestyle habits
    nidana: Optional[str] = None    # Causative factors / Triggers
    agni: Optional[str] = None      # Mandagni, Tikshnagni, Vishamagni, Samagni
    koshtha: Optional[str] = None   # Bowel habit (Mrudu, Krura, Madhyama)

class HistoryStepRequest(BaseModel):
    patientId: str
    encounterId: Optional[str] = "E2026-001"
    mode: MedicalMode = MedicalMode.ALLOPATHY
    language: Language = Language.EN
    patientInput: str
    inputType: str = "text"  # voice, touch, text
    currentStep: int = 1
    conversationHistory: List[ClinicalInterviewMessage] = []
    existingFields: Optional[Dict[str, Any]] = None

class TouchOption(BaseModel):
    label: str
    value: str

class HistoryStepResponse(BaseModel):
    nextQuestion: str
    audioPromptKey: Optional[str] = None
    touchOptions: Optional[List[TouchOption]] = None
    extractedFields: StructuredClinicalFields
    isComplete: bool = False
    redFlag: RedFlagAlert
    progressPercentage: int = 0

# ==================== Document Upload & OCR ====================

class ExtractedLabValue(BaseModel):
    testName: str
    resultValue: str
    unit: Optional[str] = None
    referenceRange: Optional[str] = None
    status: Optional[str] = "NORMAL"  # NORMAL, HIGH, LOW, ABNORMAL

class ExtractedMedication(BaseModel):
    drugName: str
    dosage: Optional[str] = None
    frequency: Optional[str] = None
    duration: Optional[str] = None

class DocumentMetadata(BaseModel):
    documentId: str
    patientId: str
    fileName: str
    fileType: str  # prescription, lab_report, discharge_summary, x_ray, other
    fileUrl: str
    uploadedAt: str
    ocrStatus: str  # completed, processing, failed
    ocrRawText: Optional[str] = None
    extractedMedications: List[ExtractedMedication] = []
    extractedLabValues: List[ExtractedLabValue] = []
    diagnosesMentioned: List[str] = []
    isImageOnly: bool = False
    disclaimer: str = "OCR text extraction only. Medical images preserved for direct physician review."

# ==================== Clinical Summary ====================

class SummaryGenerateRequest(BaseModel):
    patientId: str
    encounterId: str
    mode: MedicalMode
    language: Language = Language.EN

class IntakeSummaryResponse(BaseModel):
    summaryId: str
    patientId: str
    encounterId: str
    patientName: str
    abhaNumber: str
    mode: MedicalMode
    generatedAt: str
    verifiedByDoctor: bool = False
    doctorNotes: Optional[str] = None
    disclaimer: str = "AI-ASSISTED INTAKE — PHYSICIAN VERIFICATION REQUIRED. The AI does not diagnose, prescribe, or provide medical advice."
    
    # Modern Medicine Sections
    chiefComplaint: str
    historyOfPresentIllness: str
    duration: str
    location: Optional[str] = None
    severity: Optional[str] = None
    pastMedicalHistory: List[str] = []
    pastSurgicalHistory: List[str] = []
    currentMedications: List[str] = []
    knownAllergies: List[str] = []
    familyHistory: Optional[str] = None
    personalHistory: Optional[str] = None
    reviewOfSystems: Optional[str] = None
    
    # AYUSH Section (if applicable)
    ayushParameters: Optional[Dict[str, Any]] = None
    
    # Uploaded docs & timeline overview
    uploadedDocumentsSummary: List[Dict[str, Any]] = []
    authorizedRecordsSummary: List[Dict[str, Any]] = []

class DoctorConfirmSummaryRequest(BaseModel):
    summaryId: str
    doctorId: str
    doctorName: str
    verified: bool = True
    editedChiefComplaint: Optional[str] = None
    editedHpi: Optional[str] = None
    clinicalNotes: Optional[str] = None

# ==================== Doctor Portal & Access Control ====================

class DoctorLoginRequest(BaseModel):
    username: str
    password: str

class AccessRequestCreate(BaseModel):
    encounterId: str
    doctorId: str
    patientId: str
    purpose: str = "Pre-consultation clinical intake review and patient examination"

class AccessRespondRequest(BaseModel):
    requestId: str
    patientId: str
    status: str  # APPROVED, DENIED

class AccessStatusResponse(BaseModel):
    requestId: str
    encounterId: str
    doctorId: str
    doctorName: str
    doctorDepartment: str
    patientId: str
    status: str  # NOT_REQUESTED, REQUESTED, APPROVED, DENIED
    requestedAt: Optional[str] = None
    respondedAt: Optional[str] = None

class DoctorEncounterListItem(BaseModel):
    encounterId: str
    tokenNumber: str
    patientId: str
    patientName: str
    abhaNumber: str
    department: str
    mode: str
    status: str
    intakeCompleted: bool
    accessStatus: str
    chiefComplaintSummary: str
    createdAt: str
