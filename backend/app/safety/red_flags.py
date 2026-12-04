import re
from typing import Dict, Any, List, Optional
from pydantic import BaseModel, Field

class SafetyCheckResult(BaseModel):
    triggered: bool = False
    severity: str = "NORMAL" # NORMAL, WARNING, CRITICAL_EMERGENCY
    reasons: List[str] = Field(default_factory=list)
    actionRequired: Optional[str] = None

# Deterministic regex patterns for critical clinical red flags
RED_FLAG_PATTERNS = [
    {
        "category": "Cardiovascular Emergency",
        "pattern": r"(chest pain|crushing pain|retrosternal|pressure in chest|heart attack|सीने में दर्द|நெஞ்சு வலி).*(breath|sweat|radiat|jaw|left arm|चक्कर|घबराहट|மூச்சு)",
        "reason": "Suspected acute coronary syndrome / cardiac ischemic event"
    },
    {
        "category": "Severe Respiratory Distress",
        "pattern": r"(can'?t breathe|unable to breathe|gasping|severe breathlessness|stridor|सांस नहीं आ रही|दम घुट रहा|மூச்சுத் திணறல்)",
        "reason": "Acute severe respiratory distress / airway compromise"
    },
    {
        "category": "Neurological / Stroke Signs",
        "pattern": r"(facial droop|slurred speech|sudden weakness|paralysis|loss of consciousness|unconscious|fainted|collasped|लकवा|बेहोश|சுயநினைவின்றி)",
        "reason": "Possible acute cerebrovascular accident / loss of consciousness"
    },
    {
        "category": "Acute Severe Hemorrhage",
        "pattern": r"(vomiting blood|coughing blood|hematemesis|hemoptysis|severe bleeding|uncontrolled bleed|खून की उल्टी|ரத்த வாந்தி)",
        "reason": "Acute gastrointestinal or pulmonary hemorrhage"
    },
    {
        "category": "Anaphylaxis",
        "pattern": r"(throat swelling|tongue swell|unable to swallow|lip swell|severe allergic reaction|गले में सूजन|அலர்ஜி)",
        "reason": "Possible severe anaphylactic reaction"
    }
]

class SafetyService:
    """Deterministic, zero-latency safety layer for clinical emergency triage."""
    
    def evaluate(self, patient_input: str) -> SafetyCheckResult:
        text = str(patient_input).lower()
        
        # Check standalone severe emergency keywords
        critical_keywords = [
            "heart attack", "cardiac arrest", "crushing pain", "crushing chest",
            "cannot breathe", "can't breathe", "unable to breathe",
            "vomiting blood", "coughing blood", "loss of consciousness",
            "unconscious", "paralysis", "stroke", "suicidal", "बेहोश", "लकवा",
            "மாரடைப்பு", "மூச்சு விட முடியவில்லை"
        ]
        
        matched_reasons = []
        
        for rule in RED_FLAG_PATTERNS:
            if re.search(rule["pattern"], text):
                matched_reasons.append(f"{rule['category']}: {rule['reason']}")
                
        if not matched_reasons:
            for kw in critical_keywords:
                if kw in text:
                    matched_reasons.append(f"High risk clinical keyword detected: '{kw}'")
                    break
                    
        if matched_reasons:
            return SafetyCheckResult(
                triggered=True,
                severity="CRITICAL_EMERGENCY",
                reasons=matched_reasons,
                actionRequired="Halt automated routine intake and alert triage/hospital emergency response immediately."
            )
            
        return SafetyCheckResult(triggered=False, severity="NORMAL", reasons=[])

safety_layer = SafetyService()
