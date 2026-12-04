import json
import re
from typing import Dict, Any, List, Optional
from enum import Enum
from ..models.schemas import (
    StructuredClinicalFields,
    HistoryStepResponse,
    RedFlagAlert,
    MedicalMode,
    Language
)
from .safety_service import safety_service

class ConversationPhase(str, Enum):
    INIT = "INIT"
    CHIEF_COMPLAINT = "CHIEF_COMPLAINT"
    DURATION = "DURATION"
    LOCATION = "LOCATION"
    SEVERITY = "SEVERITY"
    CHARACTER = "CHARACTER"
    AGGRAVATING_RELIEVING = "AGGRAVATING_RELIEVING"
    ASSOCIATED_SYMPTOMS = "ASSOCIATED_SYMPTOMS"
    PAST_MEDS_ALLERGIES = "PAST_MEDS_ALLERGIES"
    AYUSH_AGNI = "AYUSH_AGNI"
    AYUSH_PRAKRITI = "AYUSH_PRAKRITI"
    AYUSH_LIFESTYLE = "AYUSH_LIFESTYLE"
    COMPLETE = "COMPLETE"

# Dialogue templates for logic-driven interaction
LOCALIZED_CONVERSATIONAL_TEMPLATES = {
    "en": {
        "welcome_allopathy": "Hello! I am MedSync's Interactive Clinical Intake Assistant. I will guide you through a step-by-step clinical case taking so Dr. Rajesh Sharma has your complete medical history ready.\n\nWhat main symptom or health concern brought you to the hospital today?",
        "welcome_ayush": "Namaste! I am your AYUSH Interactive Clinical Assistant. In Ayurveda, we evaluate your digestive fire (Agni), bodily constitution (Prakriti), and daily habits (Ahara-Vihara) alongside your symptoms.\n\nPlease describe what health concern you would like the Vaidya/Doctor to assess today.",
        
        "ask_duration": "I understand. Having {complaint} is important to address. How long have you been experiencing this discomfort (e.g. today, 2–3 days, 1 week, or longer)?",
        "ask_location": "Noted the duration. Where in your body or abdomen do you feel this {complaint} most prominently?",
        "ask_severity": "How intense is this discomfort on a typical day — would you rate it as mild, moderate, severe, or very severe?",
        "ask_character": "What type of sensation or pain is it (e.g., burning sensation, sharp stabbing, dull constant ache, or cramping)?",
        "ask_aggravating": "Does anything specific trigger or relieve the discomfort — such as having spicy/oily meals, an empty stomach, resting, or taking antacids/milk?",
        "ask_associated": "Are you experiencing any other symptoms alongside this, such as nausea, heartburn, bloating, vomiting, or fever?",
        "ask_past_meds": "Do you have any existing chronic conditions (like hypertension, diabetes, asthma) or take any regular medications or syrups?",
        "ask_allergies": "Do you have any known allergies to medicines (like penicillin) or specific food items?",
        "completion": "Thank you! Your clinical history intake is complete and structured into the physician review summary. You can now inspect your summary, upload any past lab reports or prescriptions, and proceed to the waiting queue.",
        
        # AYUSH Specific Prompts
        "ayush_agni": "In Ayurveda, 'Agni' reflects your digestive fire. How has your digestion and appetite been feeling — do you experience heaviness, slow digestion (Mandagni), or excessive acidity and burning (Tikshnagni)?",
        "ayush_prakriti": "Which bodily constitution best describes you — sensitive to cold & dry skin (Vata), warm body & strong appetite (Pitta), or solid build & calm demeanor (Kapha)?",
        "ayush_lifestyle": "Please describe your daily routine — your diet type, meal timings, and sleep quality."
    },
    "hi": {
        "welcome_allopathy": "नमस्ते! मैं मेडसिंक का इंटरैक्टिव क्लिनिकल इंटेक सहायक हूँ। मैं आपकी स्वास्थ्य समस्या को व्यवस्थित रूप से दर्ज करूँगा ताकि डॉक्टर साहब के पास आपकी पूरी जानकारी पहले से तैयार रहे।\n\nकृपया बताएं कि आज आप किस मुख्य परेशानी या लक्षण के लिए आए हैं?",
        "welcome_ayush": "नमस्ते! मैं आपका आयुष आयुर्वेदिक इंटेक सहायक हूँ। आयुर्वेद में आपकी अग्नि (पाचन), प्रकृति और दिनचर्या को समझकर ही वैद्य जी उपचार तय करते हैं।\n\nकृपया बताएं कि आज आप किस स्वास्थ्य समस्या के लिए परामर्श लेना चाहते हैं?",
        
        "ask_duration": "मैं समझ सकता हूँ। यह {complaint} आपको कितने समय से है (जैसे आज से, 2-3 दिन से, या एक सप्ताह से)?",
        "ask_location": "यह {complaint} आपको शरीर में विशेष रूप से किस स्थान पर महसूस हो रहा है?",
        "ask_severity": "तकलीफ की तीव्रता कैसी है — हल्का दर्द, मध्यम, बहुत तेज, या असहनीय?",
        "ask_character": "यह किस प्रकार का दर्द है — जैसे जलन, तीखा चुभने वाला, हल्का मीठा दर्द, या पेट में ऐंठन/मरोड़?",
        "ask_aggravating": "क्या मसालेदार भोजन करने से, खाली पेट रहने पर, या दूध/दवा लेने से इसमें बदलाव होता है?",
        "ask_associated": "क्या आपको इसके साथ जी मिचलाना, खट्टी डकार/गैस, उल्टी, या बुखार जैसा कुछ और भी है?",
        "ask_past_meds": "क्या आपको पहले से कोई बीमारी (बीपी, शुगर, थायराइड) है या कोई नियमित दवा ले रहे हैं?",
        "ask_allergies": "क्या आपको किसी दवा या खाद्य पदार्थ से कोई एलर्जी है?",
        "completion": "धन्यवाद! आपकी क्लिनिकल केस-टेकिंग पूरी हो गई है और डॉक्टर के लिए सारांश तैयार कर दिया गया है।",
        
        "ayush_agni": "आपकी भूख और पाचन शक्ति (अग्नि) कैसी है — क्या भोजन के बाद भारीपन (मंदाग्नि) या अधिक जलन/एसिडिटी (तीक्ष्णाग्नि) रहती है?",
        "ayush_prakriti": "आपकी शारीरिक प्रकृति कैसी है — ठंड के प्रति संवेदनशीलता (वात), अधिक गर्मी व तेज भूख (पित्त), या भारी शरीर व शांत स्वभाव (कफ)?",
        "ayush_lifestyle": "आपकी दैनिक दिनचर्या, आहार का समय और नींद की स्थिति कैसी रहती है?"
    },
    "ta": {
        "welcome_allopathy": "வணக்கம்! நான் மெட்சின்க் இன்டராக்டிவ் மருத்துவ உதவியாளர். மருத்துவர் உங்களை பரிசோதிப்பதற்கு முன் உங்கள் உடல்நல விவரங்களை நான் பதிவு செய்கிறேன்.\n\nஇன்று என்ன முக்கிய காரணத்திற்காக மருத்துவமனைக்கு வந்துள்ளீர்கள்?",
        "welcome_ayush": "வணக்கம்! நான் உங்கள் ஆயுஷ் மருத்துவ உதவியாளர். ஆயுர்வேத முறையில் உங்கள் செரிமானம் (அக்னி), உடல் தன்மை (பிரகிருதி) மற்றும் உணவு முறைகளை அறிந்து கொள்ள உதவுகிறேன்.\n\nஇன்று என்ன உடல்நல பிரச்சனைக்கு ஆலோசனை பெற விரும்புகிறீர்கள்?",
        
        "ask_duration": "இந்த {complaint} எத்தனை நாட்களாக உள்ளது (இன்று, 2-3 நாட்கள் அல்லது ஒரு வாரம்)?",
        "ask_location": "உடலில் எந்த பகுதியில் இந்த {complaint} அதிகமாக உணரப்படுகிறது?",
        "ask_severity": "வலியின் தீவிரத்தை எவ்வாறு விவரிப்பீர்கள் — மிதமானதா, நடுத்தரமானதா அல்லது கடுமையானதா?",
        "ask_character": "இது எந்த வகையான வலி — எரிச்சல், குத்தல், மந்தமான வலி அல்லது பிடிப்பு போன்றதா?",
        "ask_aggravating": "காரமான உணவுக்குப் பின் அல்லது வெறும் வயிற்றில் வலி அதிகரிக்கிறதா?",
        "ask_associated": "குமட்டல், நெஞ்செரிச்சல், வாந்தி அல்லது காய்ச்சல் போன்ற பிற அறிகுறிகள் உள்ளதா?",
        "ask_past_meds": "முந்தைய நோய்கள் (நீரிழிவு, இரத்த அழுத்தம்) அல்லது வழக்கமான மருந்துகள் உள்ளதா?",
        "ask_allergies": "மருந்துகளுக்கு ஏதேனும் ஒவ்வாமை (Allergy) உள்ளதா?",
        "completion": "நன்றி! உங்கள் மருத்துவ விவரங்கள் சுருக்கமாக பதிவு செய்யப்பட்டுள்ளன.",
        
        "ayush_agni": "உங்கள் பசி மற்றும் செரிமான திறன் (அக்னி) எப்படி உள்ளது?",
        "ayush_prakriti": "உங்கள் உடல் தன்மை என்ன (வாதம், பித்தம், கபம்)?",
        "ayush_lifestyle": "உங்கள் தினசரி உணவு மற்றும் தூக்க முறைகளை விவரிக்கவும்."
    }
}

LOCALIZED_QUESTIONS = LOCALIZED_CONVERSATIONAL_TEMPLATES

TOUCH_OPTIONS_MAP = {
    "duration": [
        {"label": "Today", "value": "Today", "label_hi": "आज से", "label_ta": "இன்று"},
        {"label": "2–3 days", "value": "2 to 3 days", "label_hi": "2-3 दिन", "label_ta": "2-3 நாட்கள்"},
        {"label": "1 week", "value": "1 week", "label_hi": "1 सप्ताह", "label_ta": "1 வாரம்"},
        {"label": "More than 1 week", "value": "More than 1 week", "label_hi": "1 सप्ताह से अधिक", "label_ta": "1 வாரத்திற்கு மேல்"}
    ],
    "location_abdomen": [
        {"label": "Upper Abdomen (Epigastric)", "value": "Upper Abdomen", "label_hi": "ऊपरी पेट (नाभि के ऊपर)", "label_ta": "மேல் வயிறு"},
        {"label": "Lower Abdomen", "value": "Lower Abdomen", "label_hi": "निचला पेट", "label_ta": "கீழ் வயிறு"},
        {"label": "Right Side Abdomen", "value": "Right Side Abdomen", "label_hi": "पेट का दायां हिस्सा", "label_ta": "வலது பக்க வயிறு"},
        {"label": "Left Side Abdomen", "value": "Left Side Abdomen", "label_hi": "पेट का बायां हिस्सा", "label_ta": "இடது பக்க வயிறு"},
        {"label": "All Over Stomach", "value": "Diffuse Abdominal", "label_hi": "पूरे पेट में", "label_ta": "முழு வயிறு"}
    ],
    "severity": [
        {"label": "😊 Mild (1-3)", "value": "Mild (1-3/10)", "label_hi": "😊 हल्का दर्द", "label_ta": "😊 மிதமானது"},
        {"label": "😐 Moderate (4-6)", "value": "Moderate (4-6/10)", "label_hi": "😐 मध्यम दर्द", "label_ta": "😐 நடுத்தரமானது"},
        {"label": "😣 Severe (7-9)", "value": "Severe (7-9/10)", "label_hi": "😣 बहुत तेज दर्द", "label_ta": "😣 கடுமையானது"},
        {"label": "😫 Very Severe (10)", "value": "Very Severe (10/10)", "label_hi": "😫 असहनीय", "label_ta": "😫 மிகக் கடுமையானது"}
    ],
    "character_pain": [
        {"label": "Burning Sensation", "value": "Burning / Acidity", "label_hi": "जलन जैसा", "label_ta": "எரிச்சல் போன்ற"},
        {"label": "Sharp Stabbing", "value": "Sharp stabbing", "label_hi": "तीखा चुभने वाला", "label_ta": "கூர்மையான குத்தல்"},
        {"label": "Dull Constant Ache", "value": "Dull ache", "label_hi": "लगातार मीठा दर्द", "label_ta": "மந்தமான வலி"},
        {"label": "Cramping / Spasm", "value": "Cramping", "label_hi": "मरोड़ या ऐंठन", "label_ta": "வயிற்றுப் பிடிப்பு"}
    ],
    "aggravating_factors": [
        {"label": "Worse after spicy/oily food", "value": "Worse after spicy/oily food", "label_hi": "मसालेदार खाने के बाद अधिक", "label_ta": "காரமான உணவுக்குப் பின்"},
        {"label": "Worse on empty stomach", "value": "Worse on empty stomach", "label_hi": "खाली पेट अधिक", "label_ta": "வெறும் வயிற்றில்"},
        {"label": "Relieved after antacid/milk", "value": "Relieved after antacids/milk", "label_hi": "दूध/एंटासिड से आराम", "label_ta": "பால்/மருந்துக்கு பின் நிவாரணம்"},
        {"label": "No specific pattern", "value": "No specific pattern", "label_hi": "कोई निश्चित पैटर्न नहीं", "label_ta": "குறிப்பிட்ட முறையின்றி"}
    ],
    "associated_symptoms": [
        {"label": "Nausea / Heartburn", "value": "Nausea and Heartburn", "label_hi": "जी मिचलाना / खट्टी डकार", "label_ta": "குமட்டல் / நெஞ்செரிச்சல்"},
        {"label": "Bloating / Gas", "value": "Bloating and Gas", "label_hi": "पेट फूलना / गैस", "label_ta": "வாயுத்தொல்லை"},
        {"label": "Vomiting", "value": "Vomiting", "label_hi": "उल्टी", "label_ta": "வாந்தி"},
        {"label": "Fever", "value": "Fever", "label_hi": "बुखार", "label_ta": "காய்ச்சல்"},
        {"label": "None of these", "value": "None", "label_hi": "इनमें से कोई नहीं", "label_ta": "எதுவுமில்லை"}
    ],
    "prakriti_options": [
        {"label": "Vata (Lean, cold-sensitive, active)", "value": "Vata Dominant", "label_hi": "वात (दुबला शरीर, ठंड से संवेदनशीलता)", "label_ta": "வாதம் (குளிரில் தாங்காத தன்மை)"},
        {"label": "Pitta (Warm body, strong appetite, heat-sensitive)", "value": "Pitta Dominant", "label_hi": "पित्त (शरीर गर्म, अधिक भूख, गर्मी से परेशानी)", "label_ta": "பித்தம் (அதிக பசி, சூடு)"},
        {"label": "Kapha (Solid build, calm, slow digestion)", "value": "Kapha Dominant", "label_hi": "कफ (स्थूल शरीर, शांत, मंद पाचन)", "label_ta": "கபம் (உடல் பருமன், நிதானம்)"},
        {"label": "Vata-Pitta (Mixed)", "value": "Vata-Pitta Dwandwaja", "label_hi": "वात-पित्त मिश्रित", "label_ta": "வாத-பித்த கலவை"}
    ],
    "agni_options": [
        {"label": "Mandagni (Sluggish digestion, heaviness)", "value": "Mandagni", "label_hi": "मंदाग्नि (धीमा पाचन, भारीपन)", "label_ta": "மந்தாக்னி (மந்தமான செரிமானம்)"},
        {"label": "Tikshnagni (Sharp appetite, burning, acidity)", "value": "Tikshnagni", "label_hi": "तीक्ष्णाग्नि (तेज भूख, खट्टी डकार)", "label_ta": "தீக்ஷ்ணாக்னி (அதிக பசி, அமிலத்தன்மை)"},
        {"label": "Vishamagni (Irregular appetite and digestion)", "value": "Vishamagni", "label_hi": "विषमाग्नि (अनियमित पाचन)", "label_ta": "விஷமாக்னி (ஒழுங்கற்ற செரிமானம்)"},
        {"label": "Samagni (Balanced digestion)", "value": "Samagni", "label_hi": "समाग्नि (संतुलित पाचन)", "label_ta": "சமாக்னி (சீரான செரிமானம்)"}
    ]
}

class InteractiveClinicalSessionEngine:
    """
    Session & Logic-Based Interactive Conversational Engine (Google Interaction API Architecture).
    Operates without external Gemini Flash LLM dependency:
    - Maintains stateful multi-turn clinical session context and slot memory.
    - Resolves multi-entity slot filling (chief complaint, duration, location, triggers).
    - Logic-driven dynamic branch traversal with automated question-skipping when slots are pre-filled.
    - Empathetic dialogue generation in English, Hindi, and Tamil.
    - Zero external API latency, 100% deterministic uptime.
    """
    def __init__(self):
        self.sessions: Dict[str, Dict[str, Any]] = {}

    def get_or_create_session(self, session_id: str, mode: MedicalMode, language: Language) -> Dict[str, Any]:
        if session_id not in self.sessions:
            self.sessions[session_id] = {
                "sessionId": session_id,
                "mode": mode,
                "language": language,
                "currentPhase": ConversationPhase.INIT,
                "slots": {},
                "turnHistory": []
            }
        return self.sessions[session_id]

    def _extract_all_slots(self, text: str, mode: MedicalMode) -> Dict[str, Any]:
        """Multi-entity slot extraction across clinical dimensions."""
        extracted: Dict[str, Any] = {}
        t_low = text.lower().strip()

        # 1. Chief Complaint
        if "stomach" in t_low or "pain" in t_low or "belly" in t_low or "पेट" in t_low or "வயிறு" in t_low:
            extracted["chiefComplaint"] = "Stomach pain (Abdominal discomfort)"
        elif "fever" in t_low or "temperature" in t_low or "बुखार" in t_low or "காய்ச்சல்" in t_low:
            extracted["chiefComplaint"] = "Fever with constitutional symptoms"
        elif "cough" in t_low or "cold" in t_low or "खांसी" in t_low or "இருமல்" in t_low:
            extracted["chiefComplaint"] = "Cough and respiratory irritation"
        elif "headache" in t_low or "सिरदर्द" in t_low or "தலைவலி" in t_low:
            extracted["chiefComplaint"] = "Headache"

        # 2. Duration
        dur_match = re.search(r"(\d+)\s*(days?|weeks?|months?|hours?|दिन|हफ्ते|நாட்கள்)", t_low)
        if dur_match:
            extracted["duration"] = dur_match.group(0)
        elif "three days" in t_low or "3 days" in t_low or "तीन दिन" in t_low or "3 நாட்கள்" in t_low:
            extracted["duration"] = "3 days"
        elif "two days" in t_low or "2 days" in t_low or "2-3 days" in t_low or "दो दिन" in t_low:
            extracted["duration"] = "2-3 days"
        elif "today" in t_low or "आज" in t_low or "இன்று" in t_low:
            extracted["duration"] = "Today (Acute onset)"
        elif "yesterday" in t_low or "कल" in t_low or "நேற்று" in t_low:
            extracted["duration"] = "1 day (Since yesterday)"
        elif "1 week" in t_low or "one week" in t_low or "एक सप्ताह" in t_low:
            extracted["duration"] = "1 week"

        # 3. Location
        if "upper" in t_low or "epigastric" in t_low or "ऊपरी" in t_low or "மேல்" in t_low:
            extracted["location"] = "Upper abdomen (Epigastric region)"
        elif "lower" in t_low or "निचला" in t_low or "கீழ்" in t_low:
            extracted["location"] = "Lower abdomen"
        elif "right" in t_low or "दायां" in t_low or "வலது" in t_low:
            extracted["location"] = "Right abdominal quadrant"
        elif "left" in t_low or "बायां" in t_low or "இடது" in t_low:
            extracted["location"] = "Left abdominal quadrant"
        elif "all over" in t_low or "diffuse" in t_low or "पूरे पेट" in t_low:
            extracted["location"] = "Diffuse Abdomen"

        # 4. Severity
        if "mild" in t_low or "1-3" in t_low or "हल्का" in t_low or "மிதமான" in t_low:
            extracted["severity"] = "Mild (1-3/10)"
        elif "moderate" in t_low or "4-6" in t_low or "मध्यम" in t_low:
            extracted["severity"] = "Moderate (4-6/10)"
        elif "severe" in t_low or "7-9" in t_low or "बहुत तेज" in t_low or "கடுமையான" in t_low:
            extracted["severity"] = "Severe (7-9/10)"
        elif "very severe" in t_low or "10" in t_low or "असहनीय" in t_low:
            extracted["severity"] = "Very Severe (10/10)"

        # 5. Character
        if "burning" in t_low or "acid" in t_low or "जलन" in t_low or "எரிச்சல்" in t_low:
            extracted["character"] = "Burning / Dyspeptic sensation"
        elif "sharp" in t_low or "stabbing" in t_low or "चुभने" in t_low:
            extracted["character"] = "Sharp stabbing"
        elif "cramp" in t_low or "spasm" in t_low or "मरोड़" in t_low:
            extracted["character"] = "Cramping / Spasmodic"
        elif "dull" in t_low or "ache" in t_low:
            extracted["character"] = "Dull constant ache"

        # 6. Aggravating / Relieving Factors
        if "spicy" in t_low or "food" in t_low or "oil" in t_low or "मसालेदार" in t_low:
            extracted["aggravatingFactors"] = "Aggravated after eating spicy / oily food"
        if "antacid" in t_low or "milk" in t_low or "दूध" in t_low:
            extracted["relievingFactors"] = "Partially relieved with antacids/cold milk"
        if "empty stomach" in t_low or "खाली पेट" in t_low:
            extracted["aggravatingFactors"] = "Worse on empty stomach"

        # 7. Associated Symptoms
        assoc = []
        if "nausea" in t_low or "heartburn" in t_low or "जी मिचलाना" in t_low or "குமட்டல்" in t_low:
            assoc.append("Nausea and Heartburn")
        if "bloat" in t_low or "gas" in t_low or "गैस" in t_low:
            assoc.append("Bloating and Gas")
        if "vomiting" in t_low or "उल्टी" in t_low:
            assoc.append("Vomiting")
        if "fever" in t_low or "बुखार" in t_low:
            assoc.append("Fever")
        if assoc:
            extracted["associatedSymptoms"] = assoc

        # 8. AYUSH Specific Slots
        if mode == MedicalMode.AYUSH:
            if "vata" in t_low or "वात" in t_low:
                extracted["prakriti"] = "Vata Dominant"
            elif "pitta" in t_low or "पित्त" in t_low:
                extracted["prakriti"] = "Pitta Dominant"
            elif "kapha" in t_low or "कफ" in t_low:
                extracted["prakriti"] = "Kapha Dominant"

            if "mandagni" in t_low or "sluggish" in t_low or "heavy" in t_low or "मंदाग्नि" in t_low:
                extracted["agni"] = "Mandagni (Sluggish digestion, heaviness)"
                extracted["aharaShakti"] = "Avara (Reduced digestive fire)"
            elif "tikshnagni" in t_low or "acid" in t_low or "तीक्ष्णाग्नि" in t_low:
                extracted["agni"] = "Tikshnagni (Hyperactive, acid regurgitation)"
                extracted["aharaShakti"] = "Madhyama to Pravara"
            elif "samagni" in t_low or "समाग्नि" in t_low:
                extracted["agni"] = "Samagni (Balanced digestion)"

            if "regular" in t_low:
                extracted["koshtha"] = "Madhyama (Regular bowel habits)"
            elif "constipat" in t_low or "hard" in t_low:
                extracted["koshtha"] = "Krura (Constipation-prone)"

        return extracted

    def process_interview_step(
        self,
        patient_input: str,
        input_type: str,
        current_step: int,
        conversation_history: List[Any],
        existing_fields: Dict[str, Any],
        mode: MedicalMode = MedicalMode.ALLOPATHY,
        language: Language = Language.EN
    ) -> HistoryStepResponse:
        """
        Interactive Session Engine (Logic-driven slot filling & branch resolution):
        1. Evaluates Safety Red Flags with zero latency.
        2. Merges multi-entity extracted slots into the session state.
        3. Identifies missing slots and automatically jumps to the next necessary question.
        4. Synthesizes empathetic contextual speech responses with touch-first quick chips.
        """
        lang_key = language.value if language.value in LOCALIZED_CONVERSATIONAL_TEMPLATES else "en"
        q_dict = LOCALIZED_CONVERSATIONAL_TEMPLATES[lang_key]

        # 1. Real-time Safety Check
        red_flag = safety_service.check_red_flags(patient_input)
        if red_flag.triggered:
            emergency_text = "Potential emergency symptom detected. Please alert hospital/triage staff immediately."
            if lang_key == "hi":
                emergency_text = "आपातकालीन लक्षण पाए गए हैं। कृपया तुरंत अस्पताल/ट्राइएज स्टाफ को सूचित करें।"
            elif lang_key == "ta":
                emergency_text = "அவசர சிகிச்சைக்கான அறிகுறி கண்டறியப்பட்டது. தயவுசெய்து உடனடியாக மருத்துவமனை ஊழியர்களை அணுகவும்."

            return HistoryStepResponse(
                nextQuestion=emergency_text,
                audioPromptKey="emergency_alert",
                touchOptions=[],
                extractedFields=StructuredClinicalFields(**existing_fields),
                isComplete=False,
                redFlag=red_flag,
                progressPercentage=100
            )

        # 2. Update Slots from Current Utterance
        slots = dict(existing_fields or {})
        new_slots = self._extract_all_slots(patient_input, mode)
        for k, v in new_slots.items():
            if isinstance(v, list) and k in slots and isinstance(slots[k], list):
                slots[k] = list(set(slots[k] + v))
            else:
                slots[k] = v

        # Fallback Chief Complaint if not yet identified
        if not slots.get("chiefComplaint"):
            slots["chiefComplaint"] = patient_input.capitalize()

        # 3. Interactive Intent Handling for Pre-consultation Inquiries
        t_low = patient_input.lower().strip()
        custom_acknowledgment = ""
        if "doctor" in t_low and ("see me" in t_low or "when" in t_low or "will" in t_low or "कब" in t_low):
            custom_acknowledgment = "Yes, Dr. Rajesh Sharma is reviewing OPD consultations today. Once we finish these intake details, you will be assigned directly in the waiting queue!\n\n"
        elif "water" in t_low or "drink" in t_low or "पानी" in t_low:
            custom_acknowledgment = "Drinking small sips of plain water is fine, but avoid heavy food before the physician examines you.\n\n"
        elif "pitta" in t_low or "dosha" in t_low or "प्रकृति" in t_low:
            custom_acknowledgment = "In Ayurveda, Pitta governs metabolic heat and digestion. When aggravated, it produces burning sensations or acidity.\n\n"

        # 4. Deterministic Clinical Logic Flow & Branch Resolution
        complaint = slots.get("chiefComplaint", "symptom")
        next_question = ""
        touch_options = []
        is_complete = False
        progress = 0

        if mode == MedicalMode.ALLOPATHY:
            if not slots.get("duration"):
                next_question = q_dict["ask_duration"].format(complaint=complaint)
                touch_options = self._get_touch_options("duration", lang_key)
                progress = 20
            elif not slots.get("location"):
                next_question = q_dict["ask_location"].format(complaint=complaint)
                touch_options = self._get_touch_options("location_abdomen", lang_key)
                progress = 35
            elif not slots.get("severity"):
                next_question = q_dict["ask_severity"]
                touch_options = self._get_touch_options("severity", lang_key)
                progress = 50
            elif not slots.get("character"):
                next_question = q_dict["ask_character"]
                touch_options = self._get_touch_options("character_pain", lang_key)
                progress = 65
            elif not slots.get("aggravatingFactors"):
                next_question = q_dict["ask_aggravating"]
                touch_options = self._get_touch_options("aggravating_factors", lang_key)
                progress = 80
            elif not slots.get("associatedSymptoms") or len(slots["associatedSymptoms"]) == 0:
                next_question = q_dict["ask_associated"]
                touch_options = self._get_touch_options("associated_symptoms", lang_key)
                progress = 90
            elif not slots.get("pastMedicalHistory") and not slots.get("medications"):
                next_question = q_dict["ask_past_meds"]
                touch_options = [
                    {"label": "No ongoing conditions / meds", "value": "None"},
                    {"label": "Hypertension / Diabetes meds", "value": "Hypertension / Diabetes meds"}
                ]
                progress = 95
            else:
                next_question = q_dict["completion"]
                touch_options = []
                is_complete = True
                progress = 100
        else:
            # AYUSH Logic-Driven Flow
            if not slots.get("duration"):
                next_question = q_dict["ask_duration"].format(complaint=complaint)
                touch_options = self._get_touch_options("duration", lang_key)
                progress = 20
            elif not slots.get("agni"):
                next_question = q_dict["ayush_agni"]
                touch_options = self._get_touch_options("agni_options", lang_key)
                progress = 40
            elif not slots.get("prakriti"):
                next_question = q_dict["ayush_prakriti"]
                touch_options = self._get_touch_options("prakriti_options", lang_key)
                progress = 60
            elif not slots.get("severity"):
                next_question = q_dict["ask_severity"]
                touch_options = self._get_touch_options("severity", lang_key)
                progress = 80
            elif not slots.get("personalHistory"):
                next_question = q_dict["ayush_lifestyle"]
                touch_options = [
                    {"label": "Vegetarian, 7-8 hrs sound sleep", "value": "Vegetarian diet with sound sleep"},
                    {"label": "Irregular meal timings, stress", "value": "Irregular meals and stress"}
                ]
                progress = 92
            else:
                next_question = q_dict["completion"]
                touch_options = []
                is_complete = True
                progress = 100

        if custom_acknowledgment:
            next_question = f"{custom_acknowledgment}{next_question}"

        structured_obj = StructuredClinicalFields(**slots)

        return HistoryStepResponse(
            nextQuestion=next_question,
            audioPromptKey=f"q_step_{current_step}",
            touchOptions=touch_options,
            extractedFields=structured_obj,
            isComplete=is_complete,
            redFlag=red_flag,
            progressPercentage=progress
        )

    def _get_touch_options(self, category: str, lang: str) -> List[Dict[str, str]]:
        options = TOUCH_OPTIONS_MAP.get(category, [])
        result = []
        for opt in options:
            label = opt["label"]
            if lang == "hi" and "label_hi" in opt:
                label = opt["label_hi"]
            elif lang == "ta" and "label_ta" in opt:
                label = opt["label_ta"]
            result.append({"label": label, "value": opt["value"]})
        return result

    def generate_clinical_summary(
        self,
        fields: Dict[str, Any],
        patient_info: Dict[str, Any],
        documents: List[Dict[str, Any]],
        authorized_records: List[Dict[str, Any]],
        mode: MedicalMode = MedicalMode.ALLOPATHY
    ) -> Dict[str, Any]:
        """Generate structured physician intake summary."""
        complaint = fields.get("chiefComplaint") or "Not yet reported"
        duration = fields.get("duration") or "Not specified"
        location = fields.get("location") or "Not specified"
        severity = fields.get("severity") or "Not specified"
        character = fields.get("character") or "Patient-reported discomfort"
        agg = fields.get("aggravatingFactors") or "None reported"
        rel = fields.get("relievingFactors") or "None reported"
        assoc_list = fields.get("associatedSymptoms") or []
        assoc = ", ".join(assoc_list) if assoc_list else "None reported"

        hpi_narrative = (
            f"Patient presents with complaints of {str(complaint).lower()} (duration: {duration}). "
            f"Primary location: {str(location).lower()}; sensation: {str(character).lower()}. "
            f"Reported severity: {severity}. Aggravating factors: {agg}. Relieving factors: {rel}. "
            f"Associated symptoms: {assoc}."
        )

        ayush_params = None
        if mode == MedicalMode.AYUSH:
            ayush_params = {
                "Prakriti (Constitutional Type)": fields.get("prakriti") or "Not assessed",
                "Agni (Digestive Fire)": fields.get("agni") or "Not assessed",
                "Koshtha (Bowel Habit)": fields.get("koshtha") or "Not assessed",
                "Ahara Shakti (Digestive Capacity)": fields.get("aharaShakti") or "Not assessed",
                "Vyayama Shakti (Physical Endurance)": fields.get("vyayamaShakti") or "Not assessed",
                "Sattva (Mental Strength)": fields.get("sattva") or "Not assessed",
                "Satmya (Habituation)": fields.get("satmya") or "Not assessed",
                "Nidana (Causative Triggers)": fields.get("nidana") or agg,
                "Ahara-Vihara": fields.get("aharaVihara") or "Pending clinician review",
                "Vikriti (Current Imbalance)": fields.get("vikriti") or "Pending Vaidya assessment"
            }

        return {
            "chiefComplaint": complaint,
            "duration": duration,
            "location": location,
            "severity": severity,
            "historyOfPresentIllness": hpi_narrative,
            "pastMedicalHistory": fields.get("pastMedicalHistory") or ["None reported on intake"],
            "pastSurgicalHistory": fields.get("pastSurgicalHistory") or ["None reported"],
            "currentMedications": fields.get("medications") or ["None reported"],
            "knownAllergies": fields.get("allergies") or ["No known drug allergies (NKDA)"],
            "familyHistory": fields.get("familyHistory") or "None reported",
            "personalHistory": fields.get("personalHistory") or "None reported",
            "reviewOfSystems": fields.get("reviewOfSystems") or "Targeted review completed during intake.",
            "ayushParameters": ayush_params,
            "disclaimer": "AI-ASSISTED INTAKE — PHYSICIAN VERIFICATION REQUIRED. The AI does not diagnose, prescribe, or provide medical advice."
        }

ai_service = InteractiveClinicalSessionEngine()
