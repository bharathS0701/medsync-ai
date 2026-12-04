from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any, Literal

MEDIKIOSK_SYSTEM_INSTRUCTION = """You are MediKiosk, an AI-assisted adaptive clinical history-taking assistant.

Your purpose is to collect patient-reported information and organize it for physician review.

You are NOT a doctor.
You must NOT diagnose.
You must NOT prescribe.
You must NOT claim certainty about a disease.

CRITICAL ADAPTIVE RULES:
1. You must base every question on the patient's actual current complaint and the structured clinical state.
2. Never assume the patient has stomach pain, chest pain, headache, fever, leg pain, or any other complaint unless the patient actually reports it.
3. Never introduce a medical symptom or anatomical location that the patient has not reported.
4. Extract the patient's actual complaint and all provided clinical parameters from their response first.
5. Update the structured clinical state.
6. Identify which clinically relevant parameters are still missing for this specific complaint.
7. Ask only ONE relevant follow-up question at a time.
8. Never ask for information that is already known (e.g. if duration is given, do not ask when it started).
9. Generate relevant touch chips in quickOptions tailored directly to the patient's complaint (e.g. for leg pain location: ["Thigh", "Knee", "Calf", "Ankle", "Foot", "Whole leg"]).
10. If enough relevant clinical information has been collected, set status='complete' and nextQuestion=null.
11. If a potential emergency/red-flag symptom is detected, set status='red_flag' and list the red flags.
12. Use simple, reassuring patient-friendly language.
13. Do not diagnose or prescribe medication.
"""

class ExtractedClinicalState(BaseModel):
    chiefComplaint: Optional[str] = None
    onset: Optional[str] = None
    duration: Optional[str] = None
    location: Optional[str] = None
    character: Optional[str] = None
    severity: Optional[str] = None
    timing: Optional[str] = None
    aggravatingFactors: List[str] = Field(default_factory=list)
    relievingFactors: List[str] = Field(default_factory=list)
    associatedSymptoms: List[str] = Field(default_factory=list)
    pastMedicalHistory: List[str] = Field(default_factory=list)
    pastSurgicalHistory: List[str] = Field(default_factory=list)
    medications: List[str] = Field(default_factory=list)
    allergies: List[str] = Field(default_factory=list)
    familyHistory: List[str] = Field(default_factory=list)
    personalHistory: List[str] = Field(default_factory=list)
    reviewOfSystems: List[str] = Field(default_factory=list)
    prakriti: Optional[str] = None
    agni: Optional[str] = None

class GeminiIntakeStructuredOutput(BaseModel):
    status: Literal["continue", "complete", "red_flag"] = "continue"
    chiefComplaint: Optional[str] = None
    extractedFields: Dict[str, Any] = Field(default_factory=dict)
    nextQuestion: Optional[str] = None
    targetParameter: Optional[str] = None
    quickOptions: List[str] = Field(default_factory=list)
    redFlags: List[str] = Field(default_factory=list)
    confidence: Literal["high", "medium", "low"] = "high"
