import os
import json
import re
from typing import Dict, Any, List, Optional
from ..core.config import settings
from .prompts import MEDIKIOSK_SYSTEM_INSTRUCTION, GeminiIntakeStructuredOutput

# Load complaint parameter profiles
PARAMS_PATH = os.path.join(os.path.dirname(os.path.dirname(__file__)), "core", "clinical_parameters.json")
try:
    with open(PARAMS_PATH, "r", encoding="utf-8") as f:
        CLINICAL_PARAMS_CONFIG = json.load(f).get("complaints", {})
except Exception:
    CLINICAL_PARAMS_CONFIG = {}

class OpenAIAdaptiveService:
    """
    OpenAI API Service for MediKiosk.
    Uses OpenAI models (e.g. gpt-4o-mini, gpt-4o) with structured JSON response formatting.
    Seamlessly adapts to Allopathy vs AYUSH (Ayushman) care modes.
    """
    def __init__(self):
        self.api_key = settings.OPENAI_API_KEY
        self.model_name = settings.OPENAI_MODEL or "gpt-4o-mini"
        self._client = None
        
        if self.api_key and self.api_key != "your-openai-api-key-here":
            try:
                from openai import OpenAI
                self._client = OpenAI(api_key=self.api_key, base_url=settings.OPENAI_BASE_URL)
            except Exception as e:
                print(f"Notice: OpenAI client init fallback: {e}")

    def _match_complaint_profile(self, text: str, existing_complaint: Optional[str] = None, mode: str = "allopathy") -> tuple[str, Dict[str, Any]]:
        """Identify which clinical profile in clinical_parameters.json matches the complaint."""
        if mode == "ayush":
            return "ayush", {
                "name": "AYUSH / Ayushman Holistic Assessment",
                "relevant_parameters": ["prakriti", "agni", "koshtha", "ahara_vihara", "nidana", "samprapti"],
                "touch_options": {
                    "agni": ["Mandagni (Slow digestion/Low appetite)", "Tikshnagni (High hunger/Acidity)", "Vishamagni (Irregular appetite)", "Samagni (Balanced digestion)"],
                    "prakriti": ["Vata dominant (Dryness/Cracking joints)", "Pitta dominant (Body heat/Acidity/Sweat)", "Kapha dominant (Heaviness/Lethargy)"],
                    "koshtha": ["Mrudu (Loose/Soft bowel)", "Krura (Hard/Constipated bowel)", "Madhyama (Regular bowel)"],
                    "ahara_vihara": ["Spicy/Oily food intake", "Late night sleep / Stress", "Cold weather exposure", "Sedentary routine"]
                },
                "suggestions": [
                    "I have weak digestion and feeling of heaviness",
                    "I have excessive body heat and acidity",
                    "My bowel movements are hard and irregular",
                    "It gets worse with cold and dry weather"
                ]
            }

        combined_text = f"{existing_complaint or ''} {text}".lower()
        for key, profile in CLINICAL_PARAMS_CONFIG.items():
            keywords = profile.get("keywords", [])
            if any(kw in combined_text for kw in keywords):
                return key, profile
                
        # Default generic clinical profile
        return "general", {
            "name": "General Clinical Evaluation",
            "relevant_parameters": ["location", "onset", "duration", "severity", "character", "aggravating_factors", "relieving_factors", "associated_symptoms"],
            "touch_options": {
                "duration": ["Today", "2–3 days", "1 week", "More than 1 week"],
                "severity": ["😊 Mild (1-3)", "😐 Moderate (4-6)", "😣 Severe (7-9)", "😫 Very Severe (10)"],
                "location": ["Localized to one area", "Spreading / Radiating", "All over body"],
                "character": ["Sharp pain", "Dull ache", "Burning sensation", "Throbbing", "Constant discomfort"]
            },
            "suggestions": ["It started suddenly", "It is worse with movement", "It feels severe"]
        }

    async def evaluate_turn(
        self,
        patient_input: str,
        clinical_state: Dict[str, Any],
        conversation_history: List[Dict[str, str]],
        mode: str = "allopathy",
        language: str = "en"
    ) -> GeminiIntakeStructuredOutput:
        """
        Sends conversation context + clinical state + complaint parameters to OpenAI.
        Returns validated structured JSON conforming to GeminiIntakeStructuredOutput.
        """
        profile_key, profile_data = self._match_complaint_profile(patient_input, clinical_state.get("chiefComplaint"), mode=mode)
        relevant_params = profile_data.get("relevant_parameters", [])

        # Call OpenAI API if client is configured
        if self._client:
            try:
                system_prompt = (
                    f"{MEDIKIOSK_SYSTEM_INSTRUCTION}\n\n"
                    f"Selected Medicine Type: {mode.upper()} ({'AYUSH / Ayushman Traditional Medicine' if mode == 'ayush' else 'Modern Allopathy'}).\n"
                    f"If mode is AYUSH, evaluate Dosha imbalances (Prakriti), Agni (digestive fire), Koshtha (bowels), and Ahara-Vihara (diet & lifestyle).\n"
                    f"If mode is ALLOPATHY, evaluate symptom onset, anatomical location, severity, and triggers.\n"
                    f"Always respond with a JSON object strictly matching this schema:\n"
                    f"{{\n"
                    f'  "status": "continue" | "complete" | "red_flag",\n'
                    f'  "chiefComplaint": string,\n'
                    f'  "extractedFields": {{ ... }},\n'
                    f'  "nextQuestion": string,\n'
                    f'  "targetParameter": string,\n'
                    f'  "quickOptions": [string],\n'
                    f'  "redFlags": [string]\n'
                    f"}}"
                )

                user_prompt = (
                    f"Care Mode: {mode.upper()}\n"
                    f"Language: {language}\n"
                    f"Matched Clinical Profile: {profile_data.get('name')}\n"
                    f"Relevant Parameters: {json.dumps(relevant_params)}\n"
                    f"Current Backend Clinical State: {json.dumps(clinical_state, indent=2)}\n\n"
                    f"Conversation History:\n" +
                    "\n".join([f"{m.get('sender', 'user')}: {m.get('text', '')}" for m in conversation_history[-6:]]) +
                    f"\nPatient's New Response: {patient_input}\n\n"
                    "Analyze the response, extract any mentioned entities, update the clinical state, and ask ONE follow-up question with complaint-specific quickOptions."
                )

                completion = self._client.chat.completions.create(
                    model=self.model_name,
                    messages=[
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": user_prompt}
                    ],
                    response_format={"type": "json_object"},
                    temperature=0.2,
                )

                resp_content = completion.choices[0].message.content
                if resp_content:
                    parsed_json = json.loads(resp_content)
                    return GeminiIntakeStructuredOutput(**parsed_json)
            except Exception as ex:
                print(f"OpenAI API execution notice: {ex}, utilizing deterministic data-driven engine.")

        # Deterministic data-driven evaluation
        return self._deterministic_data_driven_evaluation(patient_input, clinical_state, profile_key, profile_data, mode, language)

    def _deterministic_data_driven_evaluation(
        self,
        patient_input: str,
        clinical_state: Dict[str, Any],
        profile_key: str,
        profile_data: Dict[str, Any],
        mode: str,
        language: str
    ) -> GeminiIntakeStructuredOutput:
        """
        Deterministic data-driven engine supporting both Allopathy and AYUSH.
        """
        text_lower = patient_input.lower().strip()
        extracted: Dict[str, Any] = {}

        # 1. Chief complaint extraction
        current_complaint = clinical_state.get("chiefComplaint")
        if not current_complaint:
            if "leg" in text_lower or "knee" in text_lower or "calf" in text_lower or "ankle" in text_lower:
                current_complaint = "leg pain"
            elif "stomach" in text_lower or "abdomen" in text_lower or "belly" in text_lower:
                current_complaint = "stomach pain"
            elif "chest" in text_lower:
                current_complaint = "chest pain"
            elif "headache" in text_lower or "head" in text_lower:
                current_complaint = "headache"
            elif "fever" in text_lower:
                current_complaint = "fever"
            elif "back" in text_lower:
                current_complaint = "back pain"
            else:
                cleaned = re.sub(r"^(i have|i am having|i feel|having|my)\s+", "", text_lower).split(" for ")[0].split(" since ")[0]
                current_complaint = cleaned.capitalize() or "reported symptom"

        extracted["chiefComplaint"] = current_complaint

        # 2. Duration extraction
        dur_match = re.search(r"(\d+)\s*(days?|weeks?|months?|hours?|दिन|हफ्ते|நாட்கள்)", text_lower)
        if dur_match:
            extracted["duration"] = dur_match.group(0)
        elif "three days" in text_lower or "3 days" in text_lower:
            extracted["duration"] = "3 days"
        elif "two days" in text_lower or "2 days" in text_lower:
            extracted["duration"] = "2 days"
        elif "today" in text_lower:
            extracted["duration"] = "Today (Acute onset)"
        elif "yesterday" in text_lower:
            extracted["duration"] = "1 day (Since yesterday)"
        elif "1 week" in text_lower or "one week" in text_lower:
            extracted["duration"] = "1 week"

        # 3. Location extraction
        if "thigh" in text_lower:
            extracted["location"] = "Thigh"
        elif "knee" in text_lower:
            extracted["location"] = "Knee"
        elif "calf" in text_lower:
            extracted["location"] = "Calf"
        elif "ankle" in text_lower:
            extracted["location"] = "Ankle"
        elif "foot" in text_lower or "feet" in text_lower:
            extracted["location"] = "Foot"
        elif "whole leg" in text_lower:
            extracted["location"] = "Whole leg"
        elif "upper abdomen" in text_lower or "epigastric" in text_lower:
            extracted["location"] = "Upper abdomen"
        elif "lower abdomen" in text_lower:
            extracted["location"] = "Lower abdomen"
        elif "forehead" in text_lower:
            extracted["location"] = "Forehead"
        elif "temple" in text_lower:
            extracted["location"] = "Temples"
        elif "lower back" in text_lower:
            extracted["location"] = "Lower back"

        # 4. Severity extraction
        if "mild" in text_lower or "1-3" in text_lower:
            extracted["severity"] = "Mild"
        elif "moderate" in text_lower or "4-6" in text_lower:
            extracted["severity"] = "Moderate"
        elif "severe" in text_lower or "7-9" in text_lower:
            extracted["severity"] = "Severe"
        elif "very severe" in text_lower or "10" in text_lower:
            extracted["severity"] = "Very Severe"

        # 5. AYUSH parameters extraction (if in AYUSH mode)
        if mode == "ayush":
            if "mandagni" in text_lower or "slow digestion" in text_lower or "low appetite" in text_lower:
                extracted["agni"] = "Mandagni (Low / sluggish digestion)"
            elif "tikshnagni" in text_lower or "acid" in text_lower or "excess hunger" in text_lower:
                extracted["agni"] = "Tikshnagni (High hunger / Acidity)"
            elif "vata" in text_lower or "dryness" in text_lower or "cracking" in text_lower:
                extracted["prakriti"] = "Vata dominant (Dryness & Mobility)"
            elif "pitta" in text_lower or "heat" in text_lower:
                extracted["prakriti"] = "Pitta dominant (Body heat & Acidity)"
            elif "kapha" in text_lower or "heaviness" in text_lower:
                extracted["prakriti"] = "Kapha dominant (Heaviness & Sluggishness)"
            elif "constipated" in text_lower or "krura" in text_lower or "hard" in text_lower:
                extracted["koshtha"] = "Krura Koshtha (Hard/Constipated bowel)"
            elif "loose" in text_lower or "mrudu" in text_lower:
                extracted["koshtha"] = "Mrudu Koshtha (Loose bowel)"

        # Merge state
        merged = dict(clinical_state)
        for k, v in extracted.items():
            if isinstance(v, list) and k in merged and isinstance(merged[k], list):
                merged[k] = list(set(merged[k] + v))
            elif v is not None:
                merged[k] = v

        complaint_lower = str(merged.get("chiefComplaint", "your symptom")).lower()
        touch_map = profile_data.get("touch_options", {})
        next_q = None
        target_param = None
        quick_opts = []
        status = "continue"

        # If AYUSH Mode: probe Ayurvedic parameters
        if mode == "ayush":
            if not merged.get("duration"):
                next_q = f"How long have you experienced this {complaint_lower}?"
                target_param = "duration"
                quick_opts = ["1–2 days", "3–7 days", "2–4 weeks", "Chronic (Months)"]
            elif not merged.get("agni"):
                next_q = "How is your digestive fire (Agni) and appetite — do you feel low appetite, burning acidity, or irregular hunger?"
                target_param = "agni"
                quick_opts = touch_map.get("agni", ["Mandagni (Slow/Low appetite)", "Tikshnagni (High hunger/Acidity)", "Samagni (Normal digestion)"])
            elif not merged.get("koshtha"):
                next_q = "How are your bowel habits (Koshtha) — do you experience constipation, loose stools, or regular movements?"
                target_param = "koshtha"
                quick_opts = touch_map.get("koshtha", ["Mrudu (Soft/Loose)", "Krura (Hard/Constipated)", "Madhyama (Regular)"])
            elif not merged.get("prakriti"):
                next_q = "Do you generally feel excess body heat (Pitta), joint dryness/cracking (Vata), or heaviness/lethargy (Kapha)?"
                target_param = "prakriti"
                quick_opts = touch_map.get("prakriti", ["Vata (Dryness/Joints)", "Pitta (Heat/Acidity)", "Kapha (Heaviness)"])
            else:
                status = "complete"
                next_q = None
                target_param = None
                quick_opts = []

        # If Allopathy Mode: probe clinical parameters
        else:
            if not merged.get("duration"):
                next_q = f"When did the {complaint_lower} start?"
                target_param = "duration"
                quick_opts = touch_map.get("duration", ["Today", "2–3 days", "1 week", "More than 1 week"])
            elif not merged.get("location"):
                if "leg" in complaint_lower or "knee" in complaint_lower or "calf" in complaint_lower:
                    next_q = "Where exactly in your leg do you feel the pain?"
                    quick_opts = ["Thigh", "Knee", "Calf", "Ankle", "Foot", "Whole leg"]
                elif "head" in complaint_lower or "headache" in complaint_lower:
                    next_q = "Where in your head is the pain located?"
                    quick_opts = ["Forehead / Front", "One side (Temple)", "Back of head", "Behind eyes", "Whole head"]
                elif "stomach" in complaint_lower or "abdomen" in complaint_lower:
                    next_q = "Where exactly do you feel the pain?"
                    quick_opts = ["Upper abdomen", "Lower abdomen", "Right side", "Left side", "All over"]
                elif "chest" in complaint_lower:
                    next_q = "Where in your chest do you feel the discomfort?"
                    quick_opts = ["Center of chest", "Left side", "Right side", "Radiating to left arm/jaw"]
                elif "back" in complaint_lower:
                    next_q = "Where in your back is the pain located?"
                    quick_opts = ["Lower back", "Upper back", "Middle back", "Radiating down leg"]
                else:
                    next_q = f"Where exactly in your body do you feel this {complaint_lower}?"
                    quick_opts = touch_map.get("location", ["Localized area", "Spreading", "All over"])
                target_param = "location"
            elif not merged.get("aggravatingFactors"):
                if "leg" in complaint_lower or "knee" in complaint_lower or "back" in complaint_lower:
                    next_q = "Does walking, bearing weight, or bending make the pain worse?"
                    quick_opts = ["Worse when walking/standing", "Worse when bending", "Worse at night/rest", "Constant pain"]
                elif "stomach" in complaint_lower:
                    next_q = "Does eating make the pain worse, better, or have no effect?"
                    quick_opts = ["Worse after eating", "Worse on empty stomach", "Worse with spicy/oily food", "Relieved after antacids/milk"]
                else:
                    next_q = "Does any specific movement, food, or activity make it worse or better?"
                    quick_opts = touch_map.get("aggravating_factors", ["Worse with movement", "Worse at rest", "No specific trigger"])
                target_param = "aggravatingFactors"
            elif not merged.get("associatedSymptoms") or len(merged["associatedSymptoms"]) == 0:
                if "leg" in complaint_lower or "knee" in complaint_lower:
                    next_q = "Have you noticed any swelling, redness, numbness, or difficulty walking?"
                    quick_opts = ["Visible swelling", "Numbness / Tingling", "Difficulty walking", "None of these"]
                elif "stomach" in complaint_lower:
                    next_q = "Have you experienced nausea or vomiting?"
                    quick_opts = ["Nausea", "Vomiting", "Heartburn / Acidity", "None"]
                elif "head" in complaint_lower:
                    next_q = "Do you have nausea, sensitivity to bright light, or visual disturbances?"
                    quick_opts = ["Nausea", "Light sensitivity", "Blurry vision", "None"]
                else:
                    next_q = "Are you experiencing any other accompanying symptoms?"
                    quick_opts = touch_map.get("associated_symptoms", ["None"])
                target_param = "associatedSymptoms"
            elif not merged.get("severity"):
                next_q = "How severe is the pain on a typical day (mild, moderate, or severe)?"
                target_param = "severity"
                quick_opts = ["😊 Mild (1-3)", "😐 Moderate (4-6)", "😣 Severe (7-9)", "😫 Very Severe (10)"]
            else:
                status = "complete"
                next_q = None
                target_param = None
                quick_opts = []

        return GeminiIntakeStructuredOutput(
            status=status,
            chiefComplaint=current_complaint,
            extractedFields=extracted,
            nextQuestion=next_q,
            targetParameter=target_param,
            quickOptions=quick_opts,
            redFlags=[],
            confidence="high"
        )

openai_adaptive_service = OpenAIAdaptiveService()
