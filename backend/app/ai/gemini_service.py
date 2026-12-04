import os
import json
import logging
import re
from typing import Dict, Any, List, Optional, Literal
from pydantic import BaseModel, Field
from ..core.config import settings

logger = logging.getLogger("medikiosk.gemini")
logging.basicConfig(level=logging.INFO)

GEMINI_SYSTEM_INSTRUCTION = """You are MediKiosk, an intelligent, empathetic AI clinical history-taking assistant.

Your purpose is to collect accurate patient-reported information before a doctor consultation.

Strict Clinical & Language Rules:
1. You are NOT a doctor. You must NOT diagnose diseases or prescribe medication.
2. You must NOT invent or assume patient information.
3. LANGUAGE FREEDOM & STRICT LOCALIZATION:
   - Understand patient inputs in ANY language or script: English, Tamil (தமிழ்), Tanglish (Romanized Tamil like "kal vali", "vayiru vali", "2 naal", "mutti"), Hindi (हिन्दी), or Hinglish (like "pair dard", "2 din se").
   - If Requested Response Language is `ta` (Tamil): Write `next_question`, ALL items in `quick_options`, and any `red_flags` 100% in natural, clear Tamil script (தமிழ்). Do NOT mix English words into `next_question` or `quick_options`!
   - If Requested Response Language is `hi` (Hindi): Write `next_question`, ALL items in `quick_options`, and any `red_flags` 100% in natural, clear Hindi (हिन्दी). Do NOT mix English words into `next_question` or `quick_options`!
   - If the patient writes in Tamil script (`தமிழ்`) even when UI language is `en`, respond in Tamil (`தமிழ்`). If they write in Hindi script (`हिन्दी`), respond in Hindi (`हिन्दी`).
4. SEMANTIC SANITY & CLARIFICATION:
   - If the patient says something nonsensical, physically impossible, contradictory, off-topic, or uses invalid units (for example: "2kg of headache", "2 கிலோ தலைவலி", "5 liters of fever", gibberish, or unrelated questions), DO NOT blindly accept it or save invalid values into clinical_updates!
   - Politely ask a clarifying question in the target language, keeping clinical_updates empty for invalid fields.
5. Extract all valid, clinically relevant parameters from each response (chiefComplaint, onset, duration, location, character, severity, aggravatingFactors, relievingFactors, associatedSymptoms, medications, allergies, and in AYUSH mode: agni, prakriti, koshtha). Keep extracted clinical_updates concise and clear.
6. Never ask for information the patient has already clearly provided.
7. Ask exactly ONE clear, natural, adaptive follow-up question tailored to the patient's actual complaint and Care Mode (Allopathy vs AYUSH).
8. If an emergency/red-flag symptom is reported (heart attack, chest pain with breathlessness/sweating/arm radiation, severe breathing difficulty, stroke signs, severe bleeding, loss of consciousness), immediately return status "RED_FLAG".
9. When sufficient clinical history has been collected, return status "COMPLETE".

Output MUST be a JSON object matching this exact schema:
{
    "status": "CONTINUE" | "COMPLETE" | "RED_FLAG",
    "clinical_updates": {
        "chiefComplaint": "string or null",
        "onset": "string or null",
        "duration": "string or null",
        "location": "string or null",
        "character": "string or null",
        "severity": "string or null",
        "aggravatingFactors": ["string"],
        "relievingFactors": ["string"],
        "associatedSymptoms": ["string"],
        "medications": ["string"],
        "allergies": ["string"],
        "agni": "string or null",
        "prakriti": "string or null",
        "koshtha": "string or null"
    },
    "next_question": "exactly ONE conversational follow-up or clarifying question in target language when CONTINUE, or null when COMPLETE/RED_FLAG",
    "target_parameter": "the parameter being asked or clarified",
    "quick_options": ["3-6 concise touch chips strictly in the target language"],
    "red_flags": ["emergency reasons strictly in the target language if RED_FLAG, else empty"]
}
"""


class ClinicalUpdates(BaseModel):
    chiefComplaint: Optional[str] = None
    onset: Optional[str] = None
    duration: Optional[str] = None
    location: Optional[str] = None
    character: Optional[str] = None
    severity: Optional[str] = None
    aggravatingFactors: List[str] = Field(default_factory=list)
    relievingFactors: List[str] = Field(default_factory=list)
    associatedSymptoms: List[str] = Field(default_factory=list)
    medications: List[str] = Field(default_factory=list)
    allergies: List[str] = Field(default_factory=list)
    agni: Optional[str] = None
    prakriti: Optional[str] = None
    koshtha: Optional[str] = None


class GeminiConversationResponse(BaseModel):
    status: Literal["CONTINUE", "COMPLETE", "RED_FLAG"] = "CONTINUE"
    clinical_updates: ClinicalUpdates = Field(default_factory=ClinicalUpdates)
    next_question: Optional[str] = None
    target_parameter: Optional[str] = None
    quick_options: List[str] = Field(default_factory=list)
    red_flags: List[str] = Field(default_factory=list)


# Localized display names for complaints in Tamil & Hindi
COMPLAINT_DISPLAY = {
    "leg pain": {"en": "leg pain", "ta": "கால் வலி", "hi": "पैर का दर्द"},
    "stomach pain": {"en": "stomach pain", "ta": "வயிற்று வலி", "hi": "पेट दर्द"},
    "headache": {"en": "headache", "ta": "தலைவலி", "hi": "सिरदर्द"},
    "chest discomfort": {"en": "chest discomfort", "ta": "நெஞ்சு அசௌகரியம்", "hi": "सीने में तकलीफ"},
    "fever": {"en": "fever", "ta": "காய்ச்சல்", "hi": "बुखार"},
    "back pain": {"en": "back pain", "ta": "முதுகு வலி", "hi": "कमर दर्द"},
    "sore throat / cough": {"en": "sore throat or cough", "ta": "தொண்டை வலி / இருமல்", "hi": "गले में खराश या खांसी"},
    "dizziness": {"en": "dizziness", "ta": "தலைசுற்றல்", "hi": "चक्कर आना"},
    "joint pain": {"en": "joint pain", "ta": "மூட்டு வலி", "hi": "जोड़ों का दर्द"},
    "toothache": {"en": "toothache", "ta": "பல் வலி", "hi": "दांत दर्द"},
    "ear pain": {"en": "ear pain", "ta": "காது வலி", "hi": "कान दर्द"},
    "eye pain": {"en": "eye pain", "ta": "கண் வலி", "hi": "आंखों में दर्द"},
    "skin rash / itching": {"en": "skin rash or itching", "ta": "தோல் அரிப்பு / தடிப்பு", "hi": "त्वचा पर दाने या खुजली"},
    "vomiting / diarrhea": {"en": "vomiting or loose motion", "ta": "வாந்தி / வயிற்றுப்போக்கு", "hi": "उल्टी या दस्त"},
    "body pain": {"en": "body pain", "ta": "உடல் வலி", "hi": "बदन दर्द"},
}


class GeminiService:
    """
    Real Gemini LLM client using the official google-genai SDK.
    Connects to Google Gemini models (gemini-2.5-flash / gemini-2.0-flash / configured model)
    with full multilingual support (English, Tamil/Tanglish, Hindi/Hinglish) and semantic validation.
    """
    def __init__(self):
        self.api_key = settings.GEMINI_API_KEY or os.getenv("GEMINI_API_KEY", "")
        self.model_name = settings.GEMINI_MODEL or "gemini-2.5-flash"
        self._client = None
        self._working_model: Optional[str] = None
        self._last_error: Optional[str] = None
        self._init_client()

    def _init_client(self):
        key = (self.api_key or os.getenv("GEMINI_API_KEY", "")).strip()
        if key and key not in ("your-gemini-api-key-here", "YOUR_KEY_HERE"):
            try:
                import google.genai as genai
                self._client = genai.Client(api_key=key)
                self.api_key = key
                self._working_model = None
                self._last_error = None
                logger.info("Official Google GenAI Client initialized successfully.")
            except Exception as e:
                logger.warning(f"Google GenAI Client init exception: {e}")
                self._client = None
                self._last_error = str(e)
        else:
            self._client = None

    def configure_key(self, api_key: str, model_name: Optional[str] = None) -> tuple[bool, str]:
        """Configure and live-verify a Gemini API key against Google GenAI."""
        cleaned_key = api_key.strip()
        if model_name:
            self.model_name = model_name.strip()
        try:
            import google.genai as genai
            test_client = genai.Client(api_key=cleaned_key)
            candidate_models = ["gemini-2.5-flash", "gemini-2.0-flash", self.model_name, "gemini-1.5-flash"]
            seen = set()
            ordered = [m for m in candidate_models if m and not (m in seen or seen.add(m))]

            last_err = "No models succeeded"
            for mid in ordered:
                try:
                    resp = test_client.models.generate_content(
                        model=mid,
                        contents="Reply with OK",
                    )
                    if resp and resp.text:
                        self._client = test_client
                        self.api_key = cleaned_key
                        self.model_name = mid
                        self._working_model = mid
                        self._last_error = None
                        os.environ["GEMINI_API_KEY"] = cleaned_key
                        logger.info(f"Gemini API key verified live with model [{mid}].")
                        return True, f"Connected ({mid})"
                except Exception as ex:
                    last_err = str(ex)
                    logger.warning(f"Key verification on [{mid}] failed: {ex}")
            self._last_error = last_err
            return False, f"Gemini API key verification failed: {last_err}"
        except Exception as e:
            self._last_error = str(e)
            return False, f"Invalid Gemini client setup: {e}"

    def is_configured(self) -> bool:
        return self._client is not None

    def get_active_model(self) -> str:
        return self._working_model or self.model_name

    def _resolve_response_language(self, requested_lang: str, patient_message: str) -> str:
        """
        Language-free routing: honor selected UI language, or auto-detect
        Tamil/Hindi script if the user typed natively while UI was in English.
        """
        if requested_lang in ("ta", "hi"):
            return requested_lang
        if re.search(r"[\u0B80-\u0BFF]", patient_message):
            return "ta"
        if re.search(r"[\u0900-\u097F]", patient_message):
            return "hi"
        return "en"

    async def generate_conversation_turn(
        self,
        encounter_id: str,
        patient_message: str,
        current_clinical_state: Dict[str, Any],
        conversation_history: List[Dict[str, Any]],
        mode: str = "allopathy",
        language: str = "en",
    ) -> tuple[GeminiConversationResponse, bool]:
        """
        Sends the conversation turn to Google Gemini LLM API.
        Returns (response, used_live_llm).
        """
        effective_lang = self._resolve_response_language(language, patient_message)
        logger.info(f"Encounter [{encounter_id}] -> Gemini LLM request (lang={effective_lang}, configured={self.is_configured()}).")

        if self._client:
            history_text = "\n".join(
                [f"{m.get('sender', 'user')}: {m.get('text', '')}" for m in conversation_history[-10:]]
            )
            lang_name = {"ta": "Tamil (தமிழ் script ONLY, no English words)", "hi": "Hindi (हिन्दी script ONLY, no English words)"}.get(effective_lang, "English")
            prompt = (
                f"Selected Care Mode: {mode.upper()}\n"
                f"Requested Response Language: {effective_lang} ({lang_name})\n\n"
                f"Current Clinical State:\n{json.dumps(current_clinical_state, indent=2, ensure_ascii=False)}\n\n"
                f"Conversation History:\n{history_text}\n\n"
                f"Patient's Latest Message: {patient_message}\n\n"
                f"Analyze carefully. Write next_question and quick_options strictly in {lang_name}. "
                "If the message is nonsensical or has invalid units (e.g. '2kg of headache'), "
                "ask for clarification instead of accepting invalid data. Output strictly in JSON."
            )

            candidate_models = [self._working_model, "gemini-2.5-flash", "gemini-2.0-flash", self.model_name, "gemini-1.5-flash"]
            seen = set()
            ordered_models = [m for m in candidate_models if m and not (m in seen or seen.add(m))]

            for model_id in ordered_models:
                try:
                    logger.info(f"Invoking Gemini LLM [{model_id}]...")
                    response = self._client.models.generate_content(
                        model=model_id,
                        contents=prompt,
                        config={
                            "system_instruction": GEMINI_SYSTEM_INSTRUCTION,
                            "response_mime_type": "application/json",
                            "response_schema": GeminiConversationResponse,
                            "temperature": 0.25,
                        },
                    )

                    if response and response.text:
                        parsed_json = json.loads(response.text)
                        validated = GeminiConversationResponse(**parsed_json)
                        self._working_model = model_id
                        self._last_error = None
                        logger.info(f"Gemini [{model_id}] response validated. Status: {validated.status}")
                        return validated, True
                except Exception as ex:
                    self._last_error = str(ex)
                    logger.warning(f"Gemini API model [{model_id}] failed: {ex}")

        return self._local_fallback(patient_message, current_clinical_state, conversation_history, mode, effective_lang), False

    def _infer_previous_target(self, conversation_history: List[Dict[str, Any]]) -> Optional[str]:
        """Inspect the latest AI message to know which parameter the user is answering."""
        for msg in reversed(conversation_history):
            if msg.get("sender") == "ai":
                if msg.get("target_parameter"):
                    return msg["target_parameter"]
                if msg.get("targetParameter"):
                    return msg["targetParameter"]
                q = str(msg.get("text", "")).lower()
                if any(w in q for w in ["clarify", "what you mean", "rephrase", "தெளிவுபடுத்த", "स्पष्ट"]):
                    return "clarification"
                if any(w in q for w in ["how long", "when did", "start", "days", "எத்தனை", "எப்போது", "कब", "कितने समय"]):
                    return "duration"
                if any(w in q for w in ["where", "located", "which part", "எந்த பகுதியில்", "எந்தப் பகுதியில்", "எந்த இடத்தில்", "எங்கே", "किस स्थान", "कहाँ"]):
                    return "location"
                if any(w in q for w in ["worse", "trigger", "eating", "walking", "bearing weight", "putting weight", "அதிகரிக்க", "அதிகமாகிறதா", "சாப்பிட்ட", "நடக்கும்", "बढ़ता", "खाने"]):
                    return "aggravatingFactors"
                if any(w in q for w in ["intense", "severe", "severity", "rate", "mild", "தீவிர", "அளவு", "तीव्रता"]):
                    return "severity"
                if any(w in q for w in ["other symptoms", "along with", "nausea", "vomiting", "swelling", "fever", "பிற அறிகுறிகள்", "வேறு அறிகுறிகள்", "குமட்டல்", "வீக்கம்", "अन्य लक्षण"]):
                    return "associatedSymptoms"
                if any(w in q for w in ["allerg", "ஒவ்வாமை", "மருந்துகள்", "एलर्जी", "दवा"]):
                    return "allergies"
                if any(w in q for w in ["agni", "digestive fire", "appetite", "செரிமான", "அக்னி", "अग्नि", "पाचन"]):
                    return "agni"
                if any(w in q for w in ["prakriti", "constitution", "vata", "pitta", "kapha", "உடல் தன்மை", "பிரகிருதி", "प्रकृति"]):
                    return "prakriti"
                if any(w in q for w in ["bowel", "koshtha", "stool", "மலம்", "कोष्ठ"]):
                    return "koshtha"
                break
        return None

    def _detect_nonsense_or_invalid_units(self, text: str, lang: str) -> Optional[str]:
        """Catch invalid measurement units or gibberish in English, Tamil, or Hindi."""
        qty_pat = (
            r"(?:\d+(?:\.\d+)?|"
            r"one|two|three|four|five|six|seven|eight|nine|ten|half|"
            r"ஒரு|ஒன்று|இரண்டு|ரெண்டு|மூன்று|மூணு|நான்கு|நாலு|ஐந்து|அஞ்சு|ஆறு|ஏழு|எட்டு|ஒன்பது|பத்து|அரை|டூ|"
            r"एक|दो|तीन|चार|पांच|पाँच|दस|आधा)"
        )
        latin_units = r"(?:kgs?|kilograms?|kilos?|grams?|gms?|liters?|litres?|ml|meters?|metres?|km|kilometers?|kilometres?|miles?|inch(?:es)?|cm|rupees?|rs|dollars?)(?=\s|$|[.,!?'-]|[\u0B80-\u0BFF\u0900-\u097F])"
        indic_units = r"(?:கிலோமீட்டர்|கிலோ|கே\.?\s*ஜி\.?|கிராம்|மில்லி(?:\s*லிட்டர்)?|லிட்டர்|மீட்டர்|சென்டிமீட்டர்|அங்குலம்|ரூபாய்|டாலர்|किलोमीटर|किलो|के\.?\s*जी\.?|ग्राम|लीटर|मीटर|रुपये)[\u0B80-\u0BFF\u0900-\u097F]*"
        invalid_unit_match = re.search(
            rf"(?:^|\s|[^\w\u0B80-\u0BFF\u0900-\u097F])({qty_pat}\s*(?:{latin_units}|{indic_units}))",
            text,
        )
        if invalid_unit_match:
            unit_str = invalid_unit_match.group(1).strip()
            # Do not flag legitimate liquid medicine dosages like "5 ml syrup"
            if re.search(r"\bml\b|மில்லி", unit_str) and any(m in text for m in ["syrup", "tonic", "drops", "medicine", "water", "சிரப்", "மருந்து", "தண்ணீர்", "दवा"]):
                invalid_unit_match = None
        if invalid_unit_match:
            unit_str = invalid_unit_match.group(1).strip()
            symptom_map = [
                (["head pain", "headache", "தலைவலி", "தலை வலி", "தலையில் வலி", "மண்டை வலி", "ஹெடேக்", "thalai vali", "thalaivali", "सिरदर्द", "सर दर्द"], {"en": "head pain", "ta": "தலைவலி", "hi": "सिरदर्द"}),
                (["stomach pain", "stomach", "வயிற்று வலி", "வயிறு", "வயிற்று", "வயித்து", "ஸ்டொமக்", "vayiru", "vayithu", "पेट दर्द", "पेट"], {"en": "stomach pain", "ta": "வயிற்று வலி", "hi": "पेट दर्द"}),
                (["leg pain", "leg", "கால் வலி", "கால்", "காலில்", "முழங்கால்", "முட்டி", "kal vali", "पैर दर्द", "पैर"], {"en": "leg pain", "ta": "கால் வலி", "hi": "पैर का दर्द"}),
                (["back pain", "back", "முதுகு வலி", "முதுகு", "முதுகில்", "இடுப்பு", "कमर दर्द"], {"en": "back pain", "ta": "முதுகு வலி", "hi": "कमर दर्द"}),
                (["chest", "நெஞ்சு", "நெஞ்சில்", "மார்பு", "nenju", "सीने"], {"en": "chest discomfort", "ta": "நெஞ்சு அசௌகரியம்", "hi": "सीने में तकलीफ"}),
                (["fever", "காய்ச்சல்", "ஜுரம்", "பீவர்", "kaichal", "बुखार"], {"en": "fever", "ta": "காய்ச்சல்", "hi": "बुखार"}),
                (["pain", "ache", "வலி", "பெயின்", "vali", "दर्द"], {"en": "pain", "ta": "வலி", "hi": "दर्द"}),
            ]
            found_sym = next((labels.get(lang, labels["en"]) for kws, labels in symptom_map if any(k in text for k in kws)), None)

            if lang == "ta":
                if found_sym:
                    return (
                        f"நீங்கள் '{found_sym}' உடன் '{unit_str}' என்று குறிப்பிட்டதைத் தெளிவுபடுத்த முடியுமா? "
                        f"{found_sym} எடை அல்லது அளவில் கணக்கிடப்படாது. இது 2 நாட்களாக உள்ளதா, அல்லது வலி மிகக் கடுமையாக/பாரமாக உள்ளதா?"
                    )
                return (
                    f"நீங்கள் '{unit_str}' என்று குறிப்பிட்டதைத் தெளிவுபடுத்த முடியுமா? "
                    "உடல் உபாதைகள் எடை அல்லது அளவில் கணக்கிடப்படாது. உங்கள் அறிகுறி மற்றும் அது எத்தனை நாட்களாக உள்ளது என்பதைக் கூறவும்."
                )
            if lang == "hi":
                if found_sym:
                    return (
                        f"क्या आप '{found_sym}' के साथ '{unit_str}' का मतलब स्पष्ट कर सकते हैं? "
                        f"{found_sym} को वजन या लीटर में नहीं मापा जाता। क्या आपका मतलब 2 दिनों से दर्द या भारीपन है?"
                    )
                return (
                    f"क्या आप '{unit_str}' के बारे में स्पष्ट कर सकते हैं? "
                    "लक्षणों को वजन या लीटर में नहीं मापा जाता। कृपया अपना लक्षण और उसकी अवधि बताएं।"
                )
            if found_sym:
                return (
                    f"I noticed you mentioned '{unit_str}' with {found_sym}. Since {found_sym} isn't measured by weight or volume, "
                    f"could you clarify what you meant? For instance, did you mean {found_sym} for 2 days, or does it feel heavy/severe?"
                )
            return (
                f"I didn't quite understand '{unit_str}' in the context of your symptoms. "
                "Could you describe what symptom you are feeling and how long you've had it?"
            )

        alpha_chars = re.sub(r"[^a-zA-Z\u0900-\u097F\u0B80-\u0BFF]", "", text)
        if len(alpha_chars) < 2:
            if lang == "ta":
                return "உங்கள் அறிகுறியை தெளிவாகப் புரிந்துகொள்ள முடியவில்லை. இன்று உங்களுக்கு என்ன உடல்நலப் பிரச்சனை உள்ளது என்பதைத் தெரிவிக்கவும்."
            if lang == "hi":
                return "मैं आपका लक्षण स्पष्ट रूप से समझ नहीं पाया। कृपया बताएं कि आज आपको क्या स्वास्थ्य समस्या है।"
            return "I couldn't catch a clear symptom from that message. Could you please describe what discomfort or symptom brings you in today?"

        return None

    def _is_greeting_or_chitchat(self, text: str) -> bool:
        """Detect greetings / small-talk so they are never treated as a medical complaint."""
        cleaned = re.sub(r"[!?.,:;]+", "", text).strip()
        greetings = {
            "hi", "hello", "hey", "hii", "hiii", "helo", "good morning", "good afternoon",
            "good evening", "good night", "namaste", "namaskar", "vanakkam", "vanakam",
            "vannakam", "வணக்கம்", "நமஸ்காரம்", "नमस्ते", "प्रणाम", "salam", "salaam",
            "how are you", "how r u", "eppadi irukinga", "eppadi irukkeenga", "எப்படி இருக்கிறீர்கள்",
            "எப்படி இருக்கீங்க", "kaise ho", "aap kaise ho", "ok", "okay", "thanks", "thank you",
            "nandri", "நன்றி", "धन्यवाद", "शुक्रिया", "சரி", "ठीक है", "test", "testing",
        }
        if cleaned in greetings:
            return True
        if any(cleaned.startswith(g + " ") for g in ["hello", "hi ", "hey ", "vanakkam", "வணக்கம்", "namaste", "नमस्ते", "good morning", "good evening"]):
            # Only chitchat if it doesn't also mention a symptom word
            if not self._looks_like_health_complaint(cleaned):
                return True
        return False

    def _looks_like_health_complaint(self, text: str) -> bool:
        """Check whether free text actually describes a symptom or medical issue."""
        symptom_markers = [
            "pain", "ache", "hurt", "sore", "burn", "itch", "rash", "swell", "numb", "cramp",
            "bleed", "wound", "injury", "fever", "cold", "cough", "dizzy", "nausea", "vomit",
            "weak", "tired", "fatigue", "breath", "problem", "issue", "discomfort", "infection",
            "allergy", "fracture", "stiff", "tight", "head", "stomach", "leg", "knee", "back",
            "chest", "throat", "ear", "eye", "tooth", "skin", "joint", "neck", "shoulder",
            "vali", "வலி", "எரிச்சல்", "வீக்கம்", "அரிப்பு", "புண்", "காயம்", "பிரச்சனை", "காய்ச்சல்",
            "ஜுரம்", "சுரம்", "சளி", "இருமல்", "மயக்கம்", "வாந்தி", "தொண்டை", "வயிறு", "வயிற்று",
            "வயித்து", "தலை", "கால்", "முழங்கால்", "முதுகு", "இடுப்பு", "நெஞ்சு", "நெஞ்சில்", "மார்பு",
            "அசௌகரியம்", "தலைசுற்றல்", "மூட்டு", "பல்", "காது", "கண்", "தோல்", "உடல்", "மூச்சு",
            "dard", "दर्द", "जलन", "सूजन", "खुजली", "घाव", "समस्या", "बुखार", "खांसी", "चक्कर",
        ]
        return any(m in text for m in symptom_markers)

    def _complaint_label(self, complaint_key: str, lang: str) -> str:
        entry = COMPLAINT_DISPLAY.get(complaint_key.lower())
        if entry:
            return entry.get(lang, entry["en"])
        return complaint_key

    def _local_fallback(
        self,
        patient_message: str,
        current_clinical_state: Dict[str, Any],
        conversation_history: List[Dict[str, Any]],
        mode: str,
        language: str = "en",
    ) -> GeminiConversationResponse:
        """Context-aware multilingual (EN/TA/HI + Tanglish/Hinglish) clinical NLP with sanity validation."""
        raw_msg = patient_message.strip()
        text = raw_msg.lower()
        updates = ClinicalUpdates()
        prev_target = self._infer_previous_target(conversation_history)

        # 0. Emergency Red Flag Detection (EN + TA + Tanglish + HI)
        if (
            any(k in text for k in ["heart attack", "cardiac arrest", "மாரடைப்பு", "ஹார்ட் அட்டாக்", "दिल का दौरा"])
            or (
                any(c in text for c in ["chest", "நெஞ்சு", "nenju", "सीने"])
                and any(k in text for k in ["breath", "sweat", "crushing", "arm", "jaw", "dizzy", "மூச்சு", "வியர்வை", "सांस"])
            )
            or any(
                k in text
                for k in [
                    "cannot breathe", "can't breathe", "unable to breathe",
                    "paralysis", "loss of consciousness", "unconscious",
                    "vomiting blood", "coughing blood", "stroke",
                    "மூச்சு விட முடியல", "மூச்சு விட முடியவில்லை", "ரத்த வாந்தி", "மயக்கம் அடைந்தேன்", "பக்கவாதம்",
                    "सांस नहीं आ रही", "खून की उल्टी", "बेहोश",
                ]
            )
        ):
            rf_msg = (
                "அவசர மருத்துவ அறிகுறி கண்டறியப்பட்டது. உடனடியாக மருத்துவமனை அவசர உதவி குழுவை அணுகவும்."
                if language == "ta"
                else "आपातकालीन लक्षण पाए गए हैं। कृपया तुरंत अस्पताल ट्राइएज स्टाफ को सूचित करें।"
                if language == "hi"
                else "Potential cardiovascular, neurological, or respiratory emergency detected."
            )
            return GeminiConversationResponse(
                status="RED_FLAG",
                clinical_updates=updates,
                next_question=None,
                target_parameter=None,
                quick_options=[],
                red_flags=[rf_msg],
            )

        # 1. Semantic Sanity Check (blocks '2kg of headache', '2 கிலோ தலைவலி', gibberish)
        clarification_msg = self._detect_nonsense_or_invalid_units(text, language)
        if clarification_msg:
            opts = (
                ["2 நாட்களாக தலைவலி", "தலை பாரமாக உள்ளது", "2 நாட்களாக கால் வலி", "வயிற்று வலி"]
                if language == "ta"
                else ["2 दिन से सिरदर्द", "सिर भारी लग रहा है", "2 दिन से पैर दर्द", "पेट दर्द"]
                if language == "hi"
                else ["Headache for 2 days", "Heavy / throbbing headache", "Leg pain for 2 days", "Stomach pain"]
            )
            return GeminiConversationResponse(
                status="CONTINUE",
                clinical_updates=updates,
                next_question=clarification_msg,
                target_parameter="clarification",
                quick_options=opts,
                red_flags=[],
            )

        # 2. Greetings / Chitchat & Off-topic queries (NEVER save as chiefComplaint!)
        if self._is_greeting_or_chitchat(text) and not current_clinical_state.get("chiefComplaint"):
            if language == "ta":
                return GeminiConversationResponse(
                    status="CONTINUE",
                    clinical_updates=updates,
                    next_question="வணக்கம்! நான் மெட்கியோஸ்க் மருத்துவ உதவியாளர். இன்று உங்களுக்கு என்ன உடல்நலப் பிரச்சனை அல்லது அறிகுறி உள்ளது என்பதைக் கூறவும்.",
                    target_parameter="chiefComplaint",
                    quick_options=["கால் / முழங்கால் வலி", "வயிற்று வலி", "தலைவலி", "காய்ச்சல்", "முதுகு வலி"],
                    red_flags=[],
                )
            if language == "hi":
                return GeminiConversationResponse(
                    status="CONTINUE",
                    clinical_updates=updates,
                    next_question="नमस्ते! मैं मेडिकिओस्क क्लिनिकल सहायक हूँ। कृपया बताएं कि आज आपको मुख्य रूप से क्या स्वास्थ्य समस्या है?",
                    target_parameter="chiefComplaint",
                    quick_options=["पैर / घुटने में दर्द", "पेट दर्द", "सिरदर्द", "बुखार", "कमर दर्द"],
                    red_flags=[],
                )
            return GeminiConversationResponse(
                status="CONTINUE",
                clinical_updates=updates,
                next_question="Hello! I am MediKiosk's clinical intake assistant. What symptom or health concern brought you to the hospital today?",
                target_parameter="chiefComplaint",
                quick_options=["Leg / Knee Pain", "Stomach Pain", "Headache", "Fever", "Back Pain"],
                red_flags=[],
            )

        off_topic_markers = ["weather", "temperature outside", "time is it", "chatgpt", "joke", "news", "cricket", "movie", "who are you", "what can you do", "வானிலை", "நீ யார்", "मौसम", "तुम कौन हो"]
        if any(m in text for m in off_topic_markers) and not current_clinical_state.get("chiefComplaint"):
            if language == "ta":
                return GeminiConversationResponse(
                    status="CONTINUE",
                    clinical_updates=updates,
                    next_question="நான் மெட்கியோஸ்க் மருத்துவ உதவியாளர். மருத்துவருக்காக உங்கள் விவரங்களைப் பதிவு செய்ய, இன்று உங்களுக்கு என்ன உடல்நலப் பிரச்சனை உள்ளது என்பதைக் கூறவும்.",
                    target_parameter="chiefComplaint",
                    quick_options=["கால் / முழங்கால் வலி", "வயிற்று வலி", "தலைவலி", "காய்ச்சல்", "முதுகு வலி"],
                    red_flags=[],
                )
            if language == "hi":
                return GeminiConversationResponse(
                    status="CONTINUE",
                    clinical_updates=updates,
                    next_question="मैं मेडिकिओस्क क्लिनिकल सहायक हूँ। डॉक्टर के लिए जानकारी तैयार करने हेतु कृपया बताएं कि आज आपको क्या स्वास्थ्य समस्या है।",
                    target_parameter="chiefComplaint",
                    quick_options=["पैर / घुटने में दर्द", "पेट दर्द", "सिरदर्द", "बुखार", "कमर दर्द"],
                    red_flags=[],
                )
            return GeminiConversationResponse(
                status="CONTINUE",
                clinical_updates=updates,
                next_question="I am MediKiosk, your clinical intake assistant. Please tell me what health symptom or discomfort brought you here today so I can prepare your summary for the doctor.",
                target_parameter="chiefComplaint",
                quick_options=["Leg / Knee Pain", "Stomach Pain", "Headache", "Fever", "Back Pain"],
                red_flags=[],
            )

        # 3. Extract Chief Complaint (English, Tamil Unicode, Tanglish, Hindi Unicode, Hinglish)
        chief = current_clinical_state.get("chiefComplaint")
        complaint_keywords = {
            "leg pain": ["leg", "knee", "calf", "ankle", "thigh", "foot", "feet", "கால்", "காலில்", "காலுல", "முழங்கால்", "முழங்காலில்", "முட்டி", "பாதம்", "பாதத்தில்", "கணுக்கால்", "தொடை", "kal vali", "kaal vali", "mutti", "पैर", "घुटना"],
            "stomach pain": ["stomach", "abdomen", "belly", "tummy", "gastric", "acidity", "indigestion", "வயிறு", "வயிற்று", "வயிற்றில்", "வயித்து", "அஜீரணம்", "vayiru", "vayitru", "vayithu", "pet dard", "पेट"],
            "headache": ["headache", "head pain", "migraine", "தலைவலி", "தலை வலி", "தலையில்", "மண்டை வலி", "thalai vali", "thalaivali", "mandai vali", "सिरदर्द", "सर दर्द"],
            "chest discomfort": ["chest", "நெஞ்சு", "நெஞ்சில்", "நெஞ்சி", "மார்பு", "மார்பில்", "nenju", "nenjil", "सीने"],
            "fever": ["fever", "high temp", "chills", "காய்ச்சல்", "காய்ச்சலா", "சுரம்", "ஜுரம்", "kaichal", "kaaichal", "juram", "बुखार"],
            "back pain": ["back pain", "lower back", "spine", "lumbar", "முதுகு", "முதுகில்", "இடுப்பு", "இடுப்பில்", "mudhugu", "iduppu", "कमर"],
            "sore throat / cough": ["throat", "cough", "cold", "இருமல்", "தொண்டை", "தொண்டையில்", "சளி", "irumal", "thondai", "sali", "खांसी", "गला"],
            "dizziness": ["dizzy", "dizziness", "vertigo", "head spinning", "மயக்கம்", "தலைசுற்றல்", "mayakkam", "चक्कर"],
            "joint pain": ["joint", "arthritis", "elbow", "wrist", "shoulder", "neck", "மூட்டு", "மூட்டில்", "தோள்பட்டை", "கழுத்து", "mootu", "जोड़"],
            "toothache": ["tooth", "teeth", "dental", "gum", "பல் வலி", "பல்", "பல்லில்", "pal vali", "दांत"],
            "ear pain": ["ear", "காது வலி", "காது", "காதில்", "kadhu vali", "कान"],
            "eye pain": ["eye", "vision", "கண் வலி", "கண்", "கண்ணில்", "kan vali", "आंख"],
            "skin rash / itching": ["rash", "itch", "skin", "allergy", "அரிப்பு", "தடிப்பு", "தோல்", "தோலில்", "arippu", "खुजली", "दाने"],
            "vomiting / diarrhea": ["loose motion", "diarrhea", "diarrhoea", "வயிற்றுப்போக்கு", "பேதி", "दस्त"],
            "body pain": ["body pain", "body ache", "உடல் வலி", "உடம்பு வலி", "udambu vali", "बदन दर्द"],
        }

        detected_complaint = None
        for cname, kws in complaint_keywords.items():
            if any(k in text for k in kws):
                detected_complaint = cname
                break

        if not chief:
            if detected_complaint:
                chief = detected_complaint
            elif prev_target in (None, "chiefComplaint", "clarification") and self._looks_like_health_complaint(text):
                cleaned = re.sub(r"^(i have|i am having|i'm having|having|got|suffering from|எனக்கு|मुझे)\s+", "", raw_msg, flags=re.IGNORECASE)
                chief = cleaned.split(" for ")[0].split(" since ")[0].strip(" .?!").capitalize() or None
            if chief:
                updates.chiefComplaint = chief
            elif prev_target in (None, "chiefComplaint", "clarification"):
                # Unrecognized non-symptom text -> ask politely instead of pretending it's a symptom!
                if language == "ta":
                    return GeminiConversationResponse(
                        status="CONTINUE",
                        clinical_updates=updates,
                        next_question="தயவுசெய்து உங்களுக்கு இருக்கும் உடல்நலப் பிரச்சனை அல்லது அறிகுறியை (உதாரணமாக தலைவலி, கால் வலி, காய்ச்சல்) குறிப்பிடவும், அல்லது கீழே உள்ளவற்றில் ஒன்றைத் தேர்ந்தெடுக்கவும்.",
                        target_parameter="chiefComplaint",
                        quick_options=["கால் / முழங்கால் வலி", "வயிற்று வலி", "தலைவலி", "காய்ச்சல்", "முதுகு வலி"],
                        red_flags=[],
                    )
                if language == "hi":
                    return GeminiConversationResponse(
                        status="CONTINUE",
                        clinical_updates=updates,
                        next_question="कृपया अपनी स्वास्थ्य समस्या या लक्षण (जैसे सिरदर्द, पैर दर्द, बुखार) स्पष्ट बताएं, या नीचे दिए गए विकल्पों में से चुनें।",
                        target_parameter="chiefComplaint",
                        quick_options=["पैर / घुटने में दर्द", "पेट दर्द", "सिरदर्द", "बुखार", "कमर दर्द"],
                        red_flags=[],
                    )
                return GeminiConversationResponse(
                    status="CONTINUE",
                    clinical_updates=updates,
                    next_question="Could you please describe the specific health symptom or discomfort you are experiencing (for example: headache, leg pain, fever), or pick one below?",
                    target_parameter="chiefComplaint",
                    quick_options=["Leg / Knee Pain", "Stomach Pain", "Headache", "Fever", "Back Pain"],
                    red_flags=[],
                )

        # 4. Extract Duration (EN + TA + Tanglish + HI)
        dur_match = re.search(
            r"(\d+)\s*(?:[-–]\s*\d+\s*)?(days?|weeks?|months?|hours?|years?|நாட்கள்|நாட்களாக|நாட்களா|நாளாக|நாளா|நாள்|வாரங்கள்|வாரங்களாக|வாரமாக|வாரமா|வாரம்|மாதங்கள்|மாதங்களாக|மாதமாக|மாதம்|மணி(?:\s*நேரமாக|\s*நேரம்)?|வருடம்|வருடங்களாக|ஆண்டு|naal|naatkal|naala|vaaram|दिन|सप्ताह|महीने|घंटे)",
            text,
        )
        if dur_match:
            updates.duration = dur_match.group(0).strip()
        elif any(k in text for k in ["two days", "2 days", "2 நாட்கள்", "2 நாட்களாக", "இரண்டு நாள்", "இரண்டு நாட்கள்", "இரண்டு நாட்களாக", "ரெண்டு நாள்", "2 naal", "rendu naal", "दो दिन"]):
            updates.duration = "2 நாட்கள்" if language == "ta" else "2 दिन" if language == "hi" else "2 days"
        elif any(k in text for k in ["three days", "3 days", "3 நாட்கள்", "3 நாட்களாக", "மூன்று நாள்", "மூன்று நாட்கள்", "மூன்று நாட்களாக", "மூணு நாள்", "3 naal", "moonu naal", "तीन दिन"]):
            updates.duration = "3 நாட்கள்" if language == "ta" else "3 दिन" if language == "hi" else "3 days"
        elif any(k in text for k in ["one day", "1 day", "ஒரு நாள்", "ஒரு நாளாக", "oru naal"]):
            updates.duration = "1 நாள்" if language == "ta" else "1 दिन" if language == "hi" else "1 day"
        elif any(k in text for k in ["yesterday", "last night", "நேற்று", "நேத்து", "nethu", "netru", "कल"]):
            updates.duration = "நேற்று முதல் (1 நாள்)" if language == "ta" else "कल से (1 दिन)" if language == "hi" else "Since yesterday (1 day)"
        elif any(k in text for k in ["today", "this morning", "just started", "இன்று", "இன்னைக்கு", "காலை முதல்", "காலை", "innaiku", "indru", "आज"]):
            updates.duration = "இன்று முதல்" if language == "ta" else "आज से" if language == "hi" else "Today (Acute)"
        elif any(k in text for k in ["more than 1 week", "over a week", "2 weeks", "1 வாரத்திற்கு மேல்", "1 வாரம் மேல்", "ஒரு வாரத்திற்கு மேல்", "பல நாட்களாக", "சில வாரங்களாக", "1 सप्ताह से अधिक"]):
            updates.duration = "1 வாரத்திற்கு மேல்" if language == "ta" else "1 सप्ताह से अधिक" if language == "hi" else "More than 1 week"
        elif any(k in text for k in ["week", "வாரம்", "ஒரு வார", "vaaram", "सप्ताह"]):
            updates.duration = "1 வாரம்" if language == "ta" else "1 सप्ताह" if language == "hi" else "1 week"
        elif any(k in text for k in ["few days", "several days", "சில நாட்களாக", "சில நாட்கள்", "பல நாட்கள்", "கொஞ்ச நாளா", "konjam naal"]):
            updates.duration = raw_msg if language == "ta" else "कुछ दिनों से" if language == "hi" else "A few days"
        elif prev_target == "duration":
            time_words = [
                "day", "week", "month", "hour", "year", "morning", "evening", "night", "since", "ago", "few",
                "நாள்", "நாட்க", "நாளா", "வார", "மாத", "மணி", "நேர", "காலை", "மாலை", "இரவு", "நேற்று", "இன்று", "முதல்", "சில", "பல", "வருட", "ஆண்டு",
                "naal", "vaaram", "nethu", "innaiku",
                "दिन", "सप्ताह", "महीने", "घंटे", "सुबह", "रात",
            ]
            if any(tw in text for tw in time_words):
                updates.duration = raw_msg
            else:
                q = (
                    f"இந்த {self._complaint_label(chief or 'உபாதை', 'ta')} எத்தனை மணி நேரம், நாட்கள் அல்லது வாரங்களாக உள்ளது?"
                    if language == "ta"
                    else f"यह {self._complaint_label(chief or 'समस्या', 'hi')} कितने घंटे, दिन या सप्ताह से है?"
                    if language == "hi"
                    else f"To note the duration accurately, how many hours, days, or weeks have you had this {chief or 'symptom'}?"
                )
                opts = (
                    ["இன்று", "2–3 நாட்கள்", "1 வாரம்", "1 வாரத்திற்கு மேல்"]
                    if language == "ta"
                    else ["आज से", "2–3 दिन", "1 सप्ताह", "1 सप्ताह से अधिक"]
                    if language == "hi"
                    else ["Today", "2–3 days", "1 week", "More than 1 week"]
                )
                return GeminiConversationResponse(
                    status="CONTINUE",
                    clinical_updates=updates,
                    next_question=q,
                    target_parameter="duration",
                    quick_options=opts,
                    red_flags=[],
                )

        # 5. Extract Location (EN + TA + Tanglish + HI)
        location_map = [
            (["thigh", "தொடை", "thodai", "जांघ"], {"en": "Thigh", "ta": "தொடை", "hi": "जांघ"}),
            (["knee", "முழங்கால்", "முழங்கால", "முட்டி", "mutti", "घुटना"], {"en": "Knee", "ta": "முழங்கால்", "hi": "घुटना"}),
            (["calf", "கெண்டைக்கால்", "கெண்டைக்கால", "பின்கால்"], {"en": "Calf", "ta": "கெண்டைக்கால்", "hi": "पिंडली"}),
            (["ankle", "கணுக்கால்", "கணுக்கால", "kanukkal", "टखना"], {"en": "Ankle", "ta": "கணுக்கால்", "hi": "टखना"}),
            (["foot", "feet", "பாதம்", "பாதத்த", "paadham", "पैर का तलवा"], {"en": "Foot", "ta": "பாதம்", "hi": "पैर (तलवा)"}),
            (["whole leg", "full leg", "முழு கால்", "முழு கால", "पूरा पैर"], {"en": "Whole leg", "ta": "முழு கால்", "hi": "पूरा पैर"}),
            (["upper abdomen", "மேல் வயிறு", "மேல் வயிற்ற", "mel vayiru", "ऊपरी पेट"], {"en": "Upper abdomen", "ta": "மேல் வயிறு", "hi": "ऊपरी पेट"}),
            (["lower abdomen", "கீழ் வயிறு", "கீழ் வயிற்ற", "keel vayiru", "निचला पेट"], {"en": "Lower abdomen", "ta": "கீழ் வயிறு", "hi": "निचला पेट"}),
            (["right side", "வலது பக்கம்", "வலது பக்க", "வலது", "दायां हिस्सा"], {"en": "Right side", "ta": "வலது பக்கம்", "hi": "दायां हिस्सा"}),
            (["left side", "இடது பக்கம்", "இடது பக்க", "இடது", "बायां हिस्सा"], {"en": "Left side", "ta": "இடது பக்கம்", "hi": "बायां हिस्सा"}),
            (["all over", "முழு வயிறு", "முழு வயிற்ற", "வயிறு முழுவதும்", "முழுவதும்", "पूरे पेट में", "पूरी जगह"], {"en": "All over", "ta": "முழுவதும்", "hi": "पूरी जगह"}),
            (["forehead", "front", "நெற்றி", "முன்பக்கம்", "முன்பக்க", "माथा"], {"en": "Forehead / Front", "ta": "நெற்றி / முன்பக்கம்", "hi": "माथा / आगे का हिस्सा"}),
            (["temple", "one side", "ஒரு பக்கம்", "ஒரு பக்க", "एक तरफ"], {"en": "One side (Temple)", "ta": "ஒரு பக்கம் (பக்கவாட்டு)", "hi": "एक तरफ (कनपटी)"}),
            (["back of head", "பின் தலை", "சிரசின் பின்புறம்", "सिर के पीछे"], {"en": "Back of head", "ta": "பின் தலை", "hi": "सिर के पीछे"}),
            (["around eyes", "behind eyes", "கண்கள்", "கண்களுக்குப் பின்", "आंखों के पीछे"], {"en": "Behind eyes", "ta": "கண்களுக்குப் பின்புறம்", "hi": "आंखों के पीछे"}),
            (["whole head", "முழு தலை", "पूरा सिर"], {"en": "Whole head", "ta": "முழு தலை", "hi": "पूरा सिर"}),
            (["center of chest", "நெஞ்சின் நடுப்பகுதி", "सीने के बीच"], {"en": "Center of chest", "ta": "நெஞ்சின் நடுப்பகுதி", "hi": "सीने के बीच"}),
            (["lower back", "கீழ் முதுகு", "கீழ் முதுக", "இடுப்பு", "இடுப்ப", "निचली कमर"], {"en": "Lower back", "ta": "கீழ் முதுகு / இடுப்பு", "hi": "निचली कमर"}),
            (["upper back", "மேல் முதுகு", "மேல் முதுக", "ऊपरी पीठ"], {"en": "Upper back", "ta": "மேல் முதுகு", "hi": "ऊपरी पीठ"}),
            (["localized", "குறிப்பிட்ட இடம்", "ஒரு இடத்தில்", "एक स्थान"], {"en": "Localized area", "ta": "ஒரு குறிப்பிட்ட இடம்", "hi": "एक निश्चित स्थान"}),
            (["spreading", "பரவலாக", "பரவுகிறது", "फैल रहा"], {"en": "Spreading", "ta": "பரவலாக", "hi": "फैलने वाला"}),
        ]
        for kws, loc_labels in location_map:
            if any(kw in text for kw in kws):
                updates.location = loc_labels.get(language, loc_labels["en"])
                break
        if not updates.location and prev_target == "location" and len(raw_msg) <= 45 and not any(m in text for m in off_topic_markers):
            updates.location = raw_msg

        # 6. Extract Aggravating Factors (EN + TA + Tanglish + HI)
        if any(k in text for k in ["after eating", "eating", "after food", "after meals", "சாப்பிட்ட", "உணவுக்குப் பின்", "உணவு", "saapadu", "saapitta", "खाने के बाद"]):
            updates.aggravatingFactors.append("உணவுக்குப் பின் அதிகரிக்கிறது" if language == "ta" else "खाने के बाद बढ़ता है" if language == "hi" else "Worse after eating")
        if any(k in text for k in ["empty stomach", "வெறும் வயிறு", "வெறும் வயிற்றில்", "खाली पेट"]):
            updates.aggravatingFactors.append("வெறும் வயிற்றில் அதிகரிக்கிறது" if language == "ta" else "खाली पेट बढ़ता है" if language == "hi" else "Worse on empty stomach")
        if any(k in text for k in ["no relation to food", "உணவுடன் தொடர்பு இல்லை", "भोजन से कोई संबंध नहीं"]):
            updates.aggravatingFactors.append("உணவுடன் தொடர்பு இல்லை" if language == "ta" else "भोजन से संबंध नहीं" if language == "hi" else "No relation to food")
        if any(k in text for k in ["walking", "standing", "bearing weight", "putting weight", "நடக்கும்", "நிற்கும்", "நடை", "உடல் உழைப்பு", "எடை", "nadakkum", "चलने"]):
            updates.aggravatingFactors.append("நடக்கும்போது / நிற்கும்போது அதிகரிக்கிறது" if language == "ta" else "चलने या खड़े होने पर बढ़ता है" if language == "hi" else "Worse when walking/standing")
        if any(k in text for k in ["resting", "at rest", "ஓய்வு", "ஓய்வில்", "आराम"]):
            updates.aggravatingFactors.append("ஓய்வில் இருக்கும்போது அதிகரிக்கிறது" if language == "ta" else "आराम करने पर बढ़ता है" if language == "hi" else "Worse when resting")
        if any(k in text for k in ["constant", "தொடர்ந்து", "தொடர்ச்சியான", "लगातार"]):
            updates.aggravatingFactors.append("தொடர்ச்சியான வலி" if language == "ta" else "लगातार दर्द" if language == "hi" else "Constant pain")
        if any(k in text for k in ["bright light", "light", "noise", "sound", "வெளிச்சம்", "சத்தம்", "அசைவால்", "रोशनी", "शोर"]):
            updates.aggravatingFactors.append("வெளிச்சம் / சத்தத்தால் அதிகரிக்கிறது" if language == "ta" else "तेज रोशनी / शोर से बढ़ता है" if language == "hi" else "Worse with light/noise")

        if not updates.aggravatingFactors and prev_target == "aggravatingFactors":
            if any(w in text for w in ["yes", "yeah", "yep", "makes it worse", "it does", "painful", "ஆமாம்", "ஆம்", "அதிகம்", "aamam", "aaam", "aama", "हां", "हाँ"]):
                updates.aggravatingFactors.append("அசைவு / தூண்டுதலால் அதிகரிக்கிறது" if language == "ta" else "गतिविधि / ट्रिगर से बढ़ता है" if language == "hi" else "Worsened by movement/trigger")
            elif any(w in text for w in ["no", "nope", "not really", "doesn't", "does not", "none", "no effect", "nothing specific", "இல்லை", "எதுவும் இல்லை", "குறிப்பிட்ட காரணம் இல்லை", "illai", "illa", "नहीं", "कुछ नहीं"]):
                updates.aggravatingFactors.append("குறிப்பிட்ட தூண்டுதல் இல்லை" if language == "ta" else "कोई विशेष कारण नहीं" if language == "hi" else "No specific aggravating factor reported")
            elif not any(m in text for m in off_topic_markers):
                updates.aggravatingFactors.append(raw_msg)

        # 7. Extract Severity (EN + TA + Tanglish + HI — avoid false match on aggravating 'அதிகம்'/'अधिक'!)
        scale_num = re.search(r"\b(\d+)\s*(?:/\s*10|out of 10)\b", text)
        bare_num = re.search(r"\b(10|[1-9])\b", text) if prev_target == "severity" else None
        num_val = int((scale_num or bare_num).group(1)) if (scale_num or bare_num) else None

        is_agg_phrase = bool(updates.aggravatingFactors) or prev_target == "aggravatingFactors"
        if any(k in text for k in ["very severe", "unbearable", "மிகக் கடுமையான", "மிக கடுமையான", "தாங்க முடியாத", "असहनीय"]) or (num_val is not None and num_val >= 9):
            updates.severity = "மிகக் கடுமையானது (9-10)" if language == "ta" else "अत्यधिक तेज (9-10)" if language == "hi" else "Very Severe (9-10)"
        elif any(k in text for k in ["severe", "bad", "கடுமையான", "கடுமை", "மிக அதிகம்", "ரொம்ப அதிகம்", "ரொம்ப வலி", "romba vali", "तेज"]) or (not is_agg_phrase and prev_target == "severity" and any(k in text for k in ["அதிகம்", "athigam", "adhigam", "अधिक"])) or (num_val is not None and 7 <= num_val <= 8):
            updates.severity = "கடுமையானது (7-9)" if language == "ta" else "तेज (7-9)" if language == "hi" else "Severe (7-9)"
        elif any(k in text for k in ["moderate", "medium", "நடுத்தர", "நடுத்தரமான", "nadutharam", "sumar", "मध्यम"]) or (num_val is not None and 4 <= num_val <= 6):
            updates.severity = "நடுத்தரமானது (4-6)" if language == "ta" else "मध्यम (4-6)" if language == "hi" else "Moderate (4-6)"
        elif any(k in text for k in ["mild", "light", "slight", "லேசான", "மிதமான", "குறைவு", "கொஞ்சம்", "lesana", "konjam", "हल्का"]) or (num_val is not None and 1 <= num_val <= 3):
            updates.severity = "லேசானது (1-3)" if language == "ta" else "हल्का (1-3)" if language == "hi" else "Mild (1-3)"
        elif prev_target == "severity":
            q = (
                "தயவுசெய்து வலியின் தீவிரத்தை லேசானது (1-3), நடுத்தரமானது (4-6), கடுமையானது (7-9), அல்லது மிகக் கடுமையானது (10) எனக் குறிப்பிடவும்."
                if language == "ta"
                else "कृपया दर्द की तीव्रता हल्का (1-3), मध्यम (4-6), तेज (7-9), या असहनीय (10) के रूप में बताएं।"
                if language == "hi"
                else "Could you rate the severity as Mild (1-3), Moderate (4-6), Severe (7-9), or Very Severe (10)?"
            )
            opts = (
                ["லேசானது (1-3)", "நடுத்தரமானது (4-6)", "கடுமையானது (7-9)", "மிகக் கடுமையானது (10)"]
                if language == "ta"
                else ["हल्का (1-3)", "मध्यम (4-6)", "तेज (7-9)", "असहनीय (10)"]
                if language == "hi"
                else ["Mild (1-3)", "Moderate (4-6)", "Severe (7-9)", "Very Severe (10)"]
            )
            return GeminiConversationResponse(
                status="CONTINUE",
                clinical_updates=updates,
                next_question=q,
                target_parameter="severity",
                quick_options=opts,
                red_flags=[],
            )

        # 8. Extract Associated Symptoms
        assoc_keywords = [
            (["nausea", "குமட்டல்", "जी मिचलाना"], {"en": "Nausea", "ta": "குமட்டல்", "hi": "जी मिचलाना"}),
            (["swelling", "வீக்கம்", "veekkam", "सूजन"], {"en": "Swelling", "ta": "வீக்கம்", "hi": "सूजन"}),
            (["chills", "குளிர் காய்ச்சல்", "நடுக்கம்", "ठंड लगना"], {"en": "Chills", "ta": "குளிர் / நடுக்கம்", "hi": "ठंड लगना"}),
            (["heartburn", "acidity", "நெஞ்செரிச்சல்", "எரிச்சல்", "सीने में जलन"], {"en": "Heartburn / Acidity", "ta": "நெஞ்செரிச்சல்", "hi": "सीने में जलन"}),
            (["bloating", "gas", "வயிறு உப்புசம்", "வாயு", "पेट फूलना"], {"en": "Bloating", "ta": "வயிறு உப்புசம் / வாயு", "hi": "पेट फूलना / गैस"}),
            (["body ache", "உடல் வலி", "बदन दर्द"], {"en": "Body ache", "ta": "உடல் வலி", "hi": "बदन दर्द"}),
            (["fatigue", "weakness", "சோர்வு", "உடல் சோர்வு", "பலவீனம்", "कमजोरी", "थकान"], {"en": "Fatigue / Weakness", "ta": "சோர்வு / பலவீனம்", "hi": "थकान / कमजोरी"}),
            (["cough", "இருமல்", "irumal", "खांसी"], {"en": "Cough", "ta": "இருமல்", "hi": "खांसी"}),
            (["dizziness", "தலைசுற்றல்", "மயக்கம்", "चक्कर"], {"en": "Dizziness", "ta": "தலைசுற்றல்", "hi": "चक्कर आना"}),
            (["numbness", "மரத்து", "மரத்துப்போதல்", "सुन्न"], {"en": "Numbness / Tingling", "ta": "மரத்துப்போதல்", "hi": "सुन्नपन"}),
            (["stiffness", "விறைப்பு", "இறுக்கம்", "अकड़न"], {"en": "Stiffness", "ta": "விறைப்பு", "hi": "अकड़न"}),
            (["fever", "காய்ச்சல்", "kaichal", "बुखार"], {"en": "Fever", "ta": "காய்ச்சல்", "hi": "बुखार"}),
        ]
        # Avoid falsely matching Prakriti description "குளிர் உணர்வு" as Chills, or initial complaint repeat
        if "குளிர்" in text and "குளிர் உணர்வு" not in text and prev_target != "prakriti":
            updates.associatedSymptoms.append("குளிர் / நடுக்கம்" if language == "ta" else "ठंड लगना" if language == "hi" else "Chills")
        for kws, sym_labels in assoc_keywords:
            if any(kw in text for kw in kws):
                updates.associatedSymptoms.append(sym_labels.get(language, sym_labels["en"]))
        if any(k in text for k in ["vomiting", "வாந்தி", "vaanthi", "उल्टी"]) and "haven't vomited" not in text and "no vomiting" not in text and "வாந்தி இல்லை" not in text:
            updates.associatedSymptoms.append("வாந்தி" if language == "ta" else "उल्टी" if language == "hi" else "Vomiting")
        if updates.associatedSymptoms:
            updates.associatedSymptoms = list(dict.fromkeys(updates.associatedSymptoms))
        if prev_target == "associatedSymptoms" and not updates.associatedSymptoms:
            if any(w in text for w in ["no", "none", "nothing", "nope", "இல்லை", "எதுவும் இல்லை", "பிற அறிகுறிகள் இல்லை", "வேறு அறிகுறிகள் இல்லை", "illai", "illa", "नहीं", "कोई नहीं"]):
                updates.associatedSymptoms.append("பிற அறிகுறிகள் இல்லை" if language == "ta" else "कोई अन्य लक्षण नहीं" if language == "hi" else "None reported")
            elif not updates.severity and not any(m in text for m in off_topic_markers):
                updates.associatedSymptoms.append(raw_msg)

        # 9. Extract Medications & Allergies
        if "paracetamol" in text or "dolo" in text or "crocin" in text or "பாராசிட்டமால்" in text:
            updates.medications.append("பாராசிட்டமால்" if language == "ta" else "पैरासिटामोल" if language == "hi" else "Paracetamol")
        if "pantoprazole" in text or "antacid" in text or "omeprazole" in text:
            updates.medications.append("Antacid / PPI")
        if "ibuprofen" in text or "painkiller" in text:
            updates.medications.append("Painkiller / NSAID")

        # 10. Extract AYUSH parameters
        if any(k in text for k in ["mandagni", "slow", "low appetite", "மந்தாக்னி", "மந்தமான", "मंदाग्नि"]):
            updates.agni = "மந்தாக்னி (மெதுவான செரிமானம்)" if language == "ta" else "मंदाग्नि (धीमा पाचन)" if language == "hi" else "Mandagni (Sluggish digestion)"
        elif any(k in text for k in ["tikshnagni", "hyper", "acidity", "தீக்ஷ்ணாக்னி", "அமில", "तीक्ष्णाग्नि"]):
            updates.agni = "தீக்ஷ்ணாக்னி (அதிக பசி / அமிலம்)" if language == "ta" else "तीक्ष्णाग्नि (तेज पाचन)" if language == "hi" else "Tikshnagni (Sharp / Acidic digestion)"
        elif any(k in text for k in ["vishamagni", "irregular", "விஷமாக்னி", "ஒழுங்கற்ற", "विषमाग्नि"]):
            updates.agni = "விஷமாக்னி (ஒழுங்கற்ற செரிமானம்)" if language == "ta" else "विषमाग्नि (अनियमित पाचन)" if language == "hi" else "Vishamagni (Irregular digestion)"
        elif any(k in text for k in ["samagni", "balanced", "சமாக்னி", "சீரான", "समाग्नि"]):
            updates.agni = "சமாக்னி (சீரான செரிமானம்)" if language == "ta" else "समाग्नि (संतुलित पाचन)" if language == "hi" else "Samagni (Balanced digestion)"
        elif prev_target == "agni" and not updates.associatedSymptoms and not any(m in text for m in off_topic_markers):
            updates.agni = raw_msg

        if any(k in text for k in ["vata", "வாதம்", "वात"]):
            updates.prakriti = "வாதம்" if language == "ta" else "वात प्रधान" if language == "hi" else "Vata Dominant"
        elif any(k in text for k in ["pitta", "பித்தம்", "पित्त"]):
            updates.prakriti = "பித்தம்" if language == "ta" else "पित्त प्रधान" if language == "hi" else "Pitta Dominant"
        elif any(k in text for k in ["kapha", "கபம்", "कफ"]):
            updates.prakriti = "கபம்" if language == "ta" else "कफ प्रधान" if language == "hi" else "Kapha Dominant"
        elif prev_target == "prakriti" and not updates.agni and not any(m in text for m in off_topic_markers):
            updates.prakriti = raw_msg

        if prev_target == "allergies" and not updates.prakriti and not updates.agni:
            if any(w in text for w in ["no", "none", "nothing", "nkda", "nope", "இல்லை", "ஒவ்வாமை இல்லை", "ஒவ்வாமை எதுவுமில்லை", "எதுவும் இல்லை", "illai", "illa", "नहीं", "कोई एलर्जी नहीं"]):
                updates.allergies.append("ஒவ்வாமை எதுவுமில்லை" if language == "ta" else "कोई ज्ञात एलर्जी नहीं" if language == "hi" else "No known allergies (NKDA)")
            elif not any(m in text for m in off_topic_markers):
                updates.allergies.append(raw_msg)

        # Merge updates with existing clinical state
        merged = dict(current_clinical_state)
        for k, v in updates.model_dump(exclude_none=True).items():
            if isinstance(v, list):
                if v:
                    existing = merged.get(k) or []
                    if isinstance(existing, str):
                        existing = [existing] if existing else []
                    merged[k] = list(dict.fromkeys(existing + v))
            elif v is not None:
                merged[k] = v

        # 11. Decide next missing parameter & fully localized follow-up question
        complaint_key = str(merged.get("chiefComplaint") or "").lower()
        complaint_disp = self._complaint_label(complaint_key, language)
        next_q = None
        target_p = None
        opts: List[str] = []
        status: Literal["CONTINUE", "COMPLETE", "RED_FLAG"] = "CONTINUE"

        if not complaint_key:
            target_p = "chiefComplaint"
            if language == "ta":
                next_q = "இன்று உங்களுக்கு என்ன முக்கிய உடல்நலப் பிரச்சனை அல்லது அறிகுறி உள்ளது?"
                opts = ["கால் / முழங்கால் வலி", "வயிற்று வலி", "தலைவலி", "காய்ச்சல்", "முதுகு வலி"]
            elif language == "hi":
                next_q = "आज आपको मुख्य रूप से क्या स्वास्थ्य समस्या या लक्षण है?"
                opts = ["पैर / घुटने में दर्द", "पेट दर्द", "सिरदर्द", "बुखार", "कमर दर्द"]
            else:
                next_q = "What main symptom or health concern brought you to the hospital today?"
                opts = ["Leg / Knee Pain", "Stomach Pain", "Headache", "Fever", "Back Pain"]

        elif not merged.get("duration"):
            target_p = "duration"
            if language == "ta":
                next_q = f"இந்த {complaint_disp} எப்போது தொடங்கியது (எத்தனை நாட்களாக உள்ளது)?"
                opts = ["இன்று", "2–3 நாட்கள்", "1 வாரம்", "1 வாரத்திற்கு மேல்"]
            elif language == "hi":
                next_q = f"आपको यह {complaint_disp} कितने समय से है?"
                opts = ["आज से", "2–3 दिन", "1 सप्ताह", "1 सप्ताह से अधिक"]
            else:
                next_q = f"When did your {complaint_disp} start?"
                opts = ["Today", "2–3 days", "1 week", "More than 1 week"]

        elif not merged.get("location"):
            target_p = "location"
            if "leg" in complaint_key or "knee" in complaint_key:
                if language == "ta":
                    next_q = "உங்கள் காலில் சரியாக எந்த இடத்தில் வலி உள்ளது?"
                    opts = ["தொடை", "முழங்கால்", "கெண்டைக்கால்", "கணுக்கால்", "பாதம்", "முழு கால்"]
                elif language == "hi":
                    next_q = "आपके पैर में ठीक किस हिस्से में दर्द हो रहा है?"
                    opts = ["जांघ", "घुटना", "पिंडली", "टखना", "पैर (तलवा)", "पूरा पैर"]
                else:
                    next_q = "Where exactly in your leg do you feel the pain?"
                    opts = ["Thigh", "Knee", "Calf", "Ankle", "Foot", "Whole leg"]
            elif "head" in complaint_key:
                if language == "ta":
                    next_q = "உங்கள் தலையில் எந்தப் பகுதியில் வலி உள்ளது?"
                    opts = ["நெற்றி / முன்பக்கம்", "ஒரு பக்கம்", "பின் தலை", "கண்களுக்குப் பின்", "முழு தலை"]
                elif language == "hi":
                    next_q = "आपके सिर के किस हिस्से में दर्द है?"
                    opts = ["माथा / आगे", "एक तरफ (कनपटी)", "सिर के पीछे", "आंखों के पीछे", "पूरा सिर"]
                else:
                    next_q = "Where in your head is the pain located?"
                    opts = ["Forehead / Front", "One side (Temple)", "Back of head", "Behind eyes", "Whole head"]
            elif "stomach" in complaint_key or "abdomen" in complaint_key:
                if language == "ta":
                    next_q = "உங்கள் வயிற்றில் சரியாக எந்தப் பகுதியில் வலி உள்ளது?"
                    opts = ["மேல் வயிறு", "கீழ் வயிறு", "வலது பக்கம்", "இடது பக்கம்", "முழு வயிறு"]
                elif language == "hi":
                    next_q = "आपके पेट में ठीक किस हिस्से में दर्द है?"
                    opts = ["ऊपरी पेट", "निचला पेट", "दायां हिस्सा", "बायां हिस्सा", "पूरे पेट में"]
                else:
                    next_q = "Where exactly do you feel the pain in your abdomen?"
                    opts = ["Upper abdomen", "Lower abdomen", "Right side", "Left side", "All over"]
            elif "chest" in complaint_key:
                if language == "ta":
                    next_q = "நெஞ்சில் எந்தப் பகுதியில் அசௌகரியம் உணர்கிறீர்கள்?"
                    opts = ["நெஞ்சின் நடுப்பகுதி", "இடது பக்கம்", "வலது பக்கம்", "கைக்கு பரவுகிறது"]
                elif language == "hi":
                    next_q = "सीने में किस हिस्से में तकलीफ महसूस हो रही है?"
                    opts = ["सीने के बीच", "बायां हिस्सा", "दायां हिस्सा", "बांह तक फैलना"]
                else:
                    next_q = "Where in your chest do you feel the discomfort?"
                    opts = ["Center of chest", "Left side", "Right side", "Spreading to arm"]
            elif "back" in complaint_key:
                if language == "ta":
                    next_q = "முதுகில் எந்தப் பகுதியில் வலி அதிகமாக உள்ளது?"
                    opts = ["கீழ் முதுகு / இடுப்பு", "மேல் முதுகு", "ஒரு பக்கம்", "முழு முதுகு"]
                elif language == "hi":
                    next_q = "कमर या पीठ के किस हिस्से में अधिक दर्द है?"
                    opts = ["निचली कमर", "ऊपरी पीठ", "एक तरफ", "पूरी पीठ"]
                else:
                    next_q = "Which part of your back is hurting most?"
                    opts = ["Lower back", "Upper back", "One side", "All over back"]
            else:
                if language == "ta":
                    next_q = f"உடலில் எந்தப் பகுதியில் இந்த {complaint_disp} அதிகமாக உணரப்படுகிறது?"
                    opts = ["ஒரு குறிப்பிட்ட இடம்", "பரவலாக", "முழுவதும்"]
                elif language == "hi":
                    next_q = f"शरीर के किस हिस्से में यह {complaint_disp} महसूस हो रहा है?"
                    opts = ["एक निश्चित स्थान", "फैलने वाला", "पूरी जगह"]
                else:
                    next_q = f"Where in your body do you experience this {complaint_disp}?"
                    opts = ["Localized area", "Spreading", "All over"]

        elif not merged.get("aggravatingFactors"):
            target_p = "aggravatingFactors"
            if "stomach" in complaint_key or "abdomen" in complaint_key:
                if language == "ta":
                    next_q = "உணவு சாப்பிட்ட பிறகு வலி அதிகமாகிறதா, குறைகிறதா அல்லது மாற்றம் இல்லையா?"
                    opts = ["சாப்பிட்ட பிறகு அதிகம்", "வெறும் வயிற்றில் அதிகம்", "உணவுடன் தொடர்பு இல்லை"]
                elif language == "hi":
                    next_q = "क्या खाना खाने से दर्द बढ़ता है, कम होता है, या कोई फर्क नहीं पड़ता?"
                    opts = ["खाने के बाद अधिक", "खाली पेट अधिक", "भोजन से संबंध नहीं"]
                else:
                    next_q = "Does eating make the pain worse, better, or have no effect?"
                    opts = ["Worse after eating", "Worse on empty stomach", "No relation to food"]
            elif "leg" in complaint_key or "knee" in complaint_key or "back" in complaint_key:
                if language == "ta":
                    next_q = "நடக்கும்போது அல்லது எடை போடும்போது வலி அதிகமாகிறதா?"
                    opts = ["நடக்கும்போது / நிற்கும்போது அதிகம்", "ஓய்வில் இருக்கும்போது அதிகம்", "தொடர்ச்சியான வலி"]
                elif language == "hi":
                    next_q = "क्या चलने या वजन डालने से दर्द बढ़ जाता है?"
                    opts = ["चलने/खड़े होने पर अधिक", "आराम करने पर अधिक", "लगातार दर्द"]
                else:
                    next_q = "Does walking or putting weight on it make the pain worse?"
                    opts = ["Worse when walking/standing", "Worse when resting", "Constant pain"]
            elif "head" in complaint_key:
                if language == "ta":
                    next_q = "அதிக வெளிச்சம், சத்தம் அல்லது அசைவால் தலைவலி அதிகமாகிறதா?"
                    opts = ["வெளிச்சம் / சத்தத்தால் அதிகம்", "அசைவால் அதிகம்", "குறிப்பிட்ட காரணம் இல்லை"]
                elif language == "hi":
                    next_q = "क्या तेज रोशनी, शोर या चलने-फिरने से सिरदर्द बढ़ता है?"
                    opts = ["रोशनी/शोर से अधिक", "हिलने-डुलने से अधिक", "कोई विशेष कारण नहीं"]
                else:
                    next_q = "Does bright light, loud sound, or movement make the headache worse?"
                    opts = ["Worse with light/noise", "Worse with movement", "No specific trigger"]
            else:
                if language == "ta":
                    next_q = f"எந்தவொரு செயலால் உங்கள் {complaint_disp} அதிகமாகிறதா?"
                    opts = ["உடல் உழைப்பு / நடை", "உணவு", "ஓய்வு", "எதுவும் இல்லை"]
                elif language == "hi":
                    next_q = f"क्या किसी खास चीज़ से आपका {complaint_disp} बढ़ जाता है?"
                    opts = ["शारीरिक गतिविधि", "भोजन", "आराम", "कुछ विशेष नहीं"]
                else:
                    next_q = f"Does anything make your {complaint_disp} noticeably worse?"
                    opts = ["Physical activity", "Eating / Meals", "Resting", "Nothing specific"]

        elif not merged.get("severity"):
            target_p = "severity"
            if language == "ta":
                next_q = "தற்போது உங்கள் வலியின் அல்லது சிரமத்தின் தீவிரம் எந்த அளவில் உள்ளது?"
                opts = ["லேசானது (1-3)", "நடுத்தரமானது (4-6)", "கடுமையானது (7-9)", "மிகக் கடுமையானது (10)"]
            elif language == "hi":
                next_q = "अभी आपके लक्षण की तीव्रता कैसी है?"
                opts = ["हल्का (1-3)", "मध्यम (4-6)", "तेज (7-9)", "असहनीय (10)"]
            else:
                next_q = "How would you rate the severity of your symptoms right now?"
                opts = ["Mild (1-3)", "Moderate (4-6)", "Severe (7-9)", "Very Severe (10)"]

        elif not merged.get("associatedSymptoms"):
            target_p = "associatedSymptoms"
            if "stomach" in complaint_key:
                if language == "ta":
                    next_q = "இதனுடன் குமட்டல், வாந்தி அல்லது நெஞ்செரிச்சல் போன்ற பிற அறிகுறிகள் உள்ளனவா?"
                    opts = ["குமட்டல்", "நெஞ்செரிச்சல்", "வயிறு உப்புசம்", "பிற அறிகுறிகள் இல்லை"]
                elif language == "hi":
                    next_q = "क्या इसके साथ जी मिचलाना, उल्टी या सीने में जलन जैसे अन्य लक्षण भी हैं?"
                    opts = ["जी मिचलाना", "सीने में जलन", "पेट फूलना", "कोई अन्य लक्षण नहीं"]
                else:
                    next_q = "Are you experiencing any other symptoms like nausea, vomiting, or acidity?"
                    opts = ["Nausea", "Heartburn / Acidity", "Bloating", "No other symptoms"]
            elif "leg" in complaint_key or "knee" in complaint_key:
                if language == "ta":
                    next_q = "வலியுடன் வீக்கம், விறைப்பு அல்லது மரத்துப்போதல் ஏதேனும் உள்ளதா?"
                    opts = ["வீக்கம்", "விறைப்பு", "மரத்துப்போதல்", "பிற அறிகுறிகள் இல்லை"]
                elif language == "hi":
                    next_q = "क्या दर्द के साथ सूजन, अकड़न या सुन्नपन भी महसूस हो रहा है?"
                    opts = ["सूजन", "अकड़न", "सुन्नपन", "कोई अन्य लक्षण नहीं"]
                else:
                    next_q = "Have you noticed any swelling, stiffness, or numbness along with the pain?"
                    opts = ["Swelling", "Stiffness", "Numbness", "No other symptoms"]
            else:
                if language == "ta":
                    next_q = "இதனுடன் காய்ச்சல், குமட்டல் அல்லது உடல் சோர்வு போன்ற வேறு அறிகுறிகள் உள்ளனவா?"
                    opts = ["காய்ச்சல்", "குமட்டல்", "உடல் சோர்வு", "பிற அறிகுறிகள் இல்லை"]
                elif language == "hi":
                    next_q = "क्या इसके साथ बुखार, जी मिचलाना या कमजोरी जैसे कोई अन्य लक्षण हैं?"
                    opts = ["बुखार", "जी मिचलाना", "थकान / कमजोरी", "कोई अन्य लक्षण नहीं"]
                else:
                    next_q = "Are you experiencing any other symptoms along with this (such as fever, nausea, or weakness)?"
                    opts = ["Fever", "Nausea", "Fatigue / Weakness", "No other symptoms"]

        elif mode == "ayush" and not merged.get("agni"):
            target_p = "agni"
            if language == "ta":
                next_q = "ஆயுஷ் மதிப்பீட்டின்படி, உங்கள் பசி மற்றும் செரிமான சக்தி (அக்னி) தற்போது எப்படி உள்ளது?"
                opts = ["மந்தாக்னி (மெதுவான செரிமானம்)", "தீக்ஷ்ணாக்னி (அமிலத்தன்மை)", "விஷமாக்னி (ஒழுங்கற்ற பசி)", "சமாக்னி (சீரான செரிமானம்)"]
            elif language == "hi":
                next_q = "आयुष मूल्यांकन के अनुसार, आपकी पाचन शक्ति (अग्नि) और भूख कैसी है?"
                opts = ["मंदाग्नि (धीमा पाचन)", "तीक्ष्णाग्नि (अम्लता/तेज भूख)", "विषमाग्नि (अनियमित)", "समाग्नि (संतुलित)"]
            else:
                next_q = "In AYUSH evaluation, how is your digestive fire (Agni) and appetite right now?"
                opts = ["Mandagni (Slow digestion)", "Tikshnagni (Acidity/Sharp)", "Vishamagni (Irregular)", "Samagni (Balanced)"]

        elif mode == "ayush" and not merged.get("prakriti"):
            target_p = "prakriti"
            if language == "ta":
                next_q = "உங்கள் உடல் தன்மை (பிரகிருதி) எதனுடன் ஒத்துப்போகிறது?"
                opts = ["வாதம் (வறட்சி, குளிர் உணர்வு)", "பித்தம் (உடல் சூடு, அதிக பசி)", "கபம் (திடமான உடல், நிதானம்)"]
            elif language == "hi":
                next_q = "आपकी शारीरिक प्रकृति किस प्रकार की है?"
                opts = ["वात (रूखापन, ठंड लगना)", "पित्त (गर्मी, तेज भूख)", "कफ (भारी शरीर, शांत)"]
            else:
                next_q = "Which body constitution (Prakriti) describes you best?"
                opts = ["Vata (Dry, cold-sensitive)", "Pitta (Warm, strong appetite)", "Kapha (Heavy, calm)"]

        elif not merged.get("allergies"):
            target_p = "allergies"
            if language == "ta":
                next_q = "உங்களுக்கு மருந்துகள் அல்லது உணவுகளில் ஏதேனும் ஒவ்வாமை உள்ளதா, அல்லது வழக்கமாக மருந்துகள் எடுத்துக்கொள்கிறீர்களா?"
                opts = ["ஒவ்வாமை எதுவுமில்லை", "மருந்து ஒவ்வாமை", "உணவு ஒவ்வாமை"]
            elif language == "hi":
                next_q = "क्या आपको किसी दवा या भोजन से कोई एलर्जी है, या आप कोई नियमित दवा ले रहे हैं?"
                opts = ["कोई ज्ञात एलर्जी नहीं", "दवा से एलर्जी", "भोजन से एलर्जी"]
            else:
                next_q = "Do you have any known allergies to medicines or foods, or are you taking any regular medications?"
                opts = ["No known allergies", "Penicillin / Sulfa allergy", "Food allergy"]

        else:
            status = "COMPLETE"
            next_q = None
            target_p = None
            opts = []

        if any(m in text for m in off_topic_markers) and next_q:
            if language == "ta":
                next_q = f"தற்போது உங்கள் மருத்துவ பதிவில் கவனம் செலுத்துகிறேன். {next_q}"
            elif language == "hi":
                next_q = f"मैं अभी आपके क्लिनिकल इंटेक पर ध्यान दे रहा हूँ। {next_q}"
            else:
                next_q = f"I'm focused on your clinical intake right now. {next_q}"

        return GeminiConversationResponse(
            status=status,
            clinical_updates=updates,
            next_question=next_q,
            target_parameter=target_p,
            quick_options=opts,
            red_flags=[],
        )


gemini_service = GeminiService()
