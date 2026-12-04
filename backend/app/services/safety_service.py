import re
from typing import List, Dict, Tuple, Any
from ..models.schemas import RedFlagAlert

# Critical clinical red flag definitions
EMERGENCY_RULES: List[Dict[str, Any]] = [
    {
        "category": "CARDIOVASCULAR_EMERGENCY",
        "patterns": [
            r"chest\s*pain", r"heart\s*attack", r"pressure\s*in\s*chest", r"crushing\s*pain",
            r"radiat(ing|es?)\s*to\s*(arm|jaw|neck|back|shoulder)", r"syncope", r"blackout",
            r"सीने\s*में\s*दर्द", r"दिल\s*का\s*दौरा", r"நெஞ்சு\s*வலி"
        ],
        "message": "Potential emergency symptom detected (Severe chest pain / cardiovascular indicator). Please alert hospital/triage staff immediately."
    },
    {
        "category": "RESPIRATORY_DISTRESS",
        "patterns": [
            r"breathless(ness)?", r"short(ness)?\s*of\s*breath", r"can'?t\s*breathe", r"difficulty\s*breathing",
            r"gasping", r"stridor", r"suffocat(ing|ion)", r"सांस\s*लेने\s*में\s*तकलीफ", r"மூச்சுத்திணறல்"
        ],
        "message": "Potential respiratory emergency symptom detected. Please alert hospital/triage staff immediately."
    },
    {
        "category": "NEUROLOGICAL_EMERGENCY",
        "patterns": [
            r"sudden\s*weakness", r"face\s*droop(ing)?", r"slurred\s*speech", r"loss\s*of\s*vision",
            r"sudden\s*numbness", r"hemiparesis", r"stroke", r"seizure", r"convulsion",
            r"लकवा", r"दौरा", r"பக்கவாதம்"
        ],
        "message": "Potential acute neurological / stroke symptom detected. Please alert hospital/triage staff immediately."
    },
    {
        "category": "ANAPHYLAXIS_OR_SHOCK",
        "patterns": [
            r"throat\s*closing", r"swollen\s*tongue", r"severe\s*allergic\s*reaction", r"anaphyla(xis|ctic)",
            r"unconscious", r"collapsed", r"unresponsive", r"बेहोश"
        ],
        "message": "Critical allergic or shock symptom detected. Please alert hospital/triage staff immediately."
    }
]

class SafetyService:
    @staticmethod
    def check_red_flags(user_input: str) -> RedFlagAlert:
        """Rule-based emergency safety detection."""
        if not user_input or len(user_input.strip()) == 0:
            return RedFlagAlert(triggered=False, severity="NORMAL")

        normalized = user_input.lower().strip()
        matched_keywords: List[str] = []
        alert_message: str = ""

        for rule in EMERGENCY_RULES:
            for pattern in rule["patterns"]:
                match = re.search(pattern, normalized, re.IGNORECASE)
                if match:
                    matched_keywords.append(match.group(0))
                    if not alert_message:
                        alert_message = rule["message"]

        if matched_keywords:
            return RedFlagAlert(
                triggered=True,
                severity="EMERGENCY",
                message=alert_message or "Potential emergency symptom detected. Please alert hospital/triage staff immediately.",
                actionRequired="Notify Triage Nurse / Immediate Physician Review",
                keywordsFound=list(set(matched_keywords))
            )

        return RedFlagAlert(
            triggered=False,
            severity="NORMAL",
            message=None,
            actionRequired=None,
            keywordsFound=[]
        )

safety_service = SafetyService()
