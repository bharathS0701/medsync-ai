import {
  PatientInfo,
  DoctorInfo,
  MedicalMode,
  Language,
  StructuredClinicalFields,
  MedicalDocument,
  IntakeSummary,
  DoctorEncounter,
  AccessRequestStatus,
  AuthorizedRecord
} from '../types';

const API_BASE = '/api';

export const api = {
  // Auth
  async loginPatient(abhaNumber: string, language: Language, mode: MedicalMode): Promise<PatientInfo> {
    const res = await fetch(`${API_BASE}/auth/patient`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ abhaNumber, language, mode })
    });
    if (!res.ok) throw new Error('Patient authentication failed');
    return res.json();
  },

  async loginDoctor(username: string, password: string): Promise<DoctorInfo> {
    const res = await fetch(`${API_BASE}/auth/doctor`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.detail || 'Invalid doctor credentials');
    }
    return res.json();
  },

  // ABDM Interoperability
  async verifyAbha(abhaNumber: string) {
    const res = await fetch(`${API_BASE}/abdm/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ abhaNumber })
    });
    return res.json();
  },

  async getAuthorizedRecords(patientId: string): Promise<{ records: AuthorizedRecord[] }> {
    const res = await fetch(`${API_BASE}/abdm/records/${patientId}`);
    return res.json();
  },

  // Consent
  async submitConsent(patientId: string, accepted: boolean) {
    const res = await fetch(`${API_BASE}/consent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ patientId, accepted })
    });
    return res.json();
  },

  async getConsent(patientId: string) {
    const res = await fetch(`${API_BASE}/consent/${patientId}`);
    return res.json();
  },

  async revokeConsent(patientId: string) {
    const res = await fetch(`${API_BASE}/consent/revoke`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ patientId })
    });
    return res.json();
  },

  // Clinical Intake History
  async getInitialQuestion(mode: MedicalMode, language: Language) {
    const res = await fetch(`${API_BASE}/history/initial?mode=${mode}&language=${language}`);
    return res.json();
  },

  async sendConversationMessage(
    encounterId: string,
    message: string,
    mode: MedicalMode,
    language: Language,
    patientId?: string
  ) {
    const res = await fetch(`${API_BASE}/conversation/message`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        encounter_id: encounterId,
        patient_id: patientId,
        message: message,
        mode: mode,
        language: language
      })
    });
    if (!res.ok) {
      throw new Error(`Conversation API error: ${res.status}`);
    }
    return res.json();
  },

  async resetConversation(encounterId?: string, patientId?: string) {
    const res = await fetch(`${API_BASE}/conversation/reset`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        encounter_id: encounterId,
        patient_id: patientId
      })
    });
    return res.json();
  },

  async checkAiHealth() {
    const res = await fetch(`${API_BASE}/health/ai`);
    return res.json();
  },

  async configureAiKey(apiKey: string, modelName = 'gemini-3.7-flash') {
    const res = await fetch(`${API_BASE}/health/ai/configure`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ api_key: apiKey, model_name: modelName })
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || 'Failed to configure Gemini API key');
    }
    return res.json();
  },

  async sendHistoryResponse(payload: {
    patientId: string;
    encounterId?: string;
    mode: MedicalMode;
    language: Language;
    patientInput: string;
    inputType: string;
    currentStep: number;
    conversationHistory: any[];
    existingFields: any;
  }) {
    const res = await fetch(`${API_BASE}/conversation/message`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        encounter_id: payload.encounterId || `ENC-${payload.patientId}`,
        patient_id: payload.patientId,
        message: payload.patientInput,
        mode: payload.mode,
        language: payload.language
      })
    });
    if (!res.ok) {
      throw new Error(`Conversation API error: ${res.status}`);
    }
    const data = await res.json();
    
    const completeMsg =
      payload.language === 'ta'
        ? 'நன்றி! உங்கள் மருத்துவ விவரங்கள் முழுமையாகப் பதிவு செய்யப்பட்டு மருத்துவருக்காகத் தொகுக்கப்பட்டுள்ளன.'
        : payload.language === 'hi'
        ? 'धन्यवाद! आपका क्लिनिकल इतिहास सफलतापूर्वक दर्ज हो गया है और डॉक्टर के लिए तैयार कर दिया गया है।'
        : 'Thank you! Your clinical intake is complete and structured for your doctor.';

    const continueFallbackMsg =
      payload.language === 'ta'
        ? 'உங்கள் அறிகுறிகளைப் பற்றி இன்னும் சிறிது விவரிக்க முடியுமா?'
        : payload.language === 'hi'
        ? 'क्या आप अपने लक्षणों के बारे में थोड़ा और विस्तार से बता सकते हैं?'
        : 'Could you tell me a bit more about your symptoms?';

    const emergencyActionMsg =
      payload.language === 'ta'
        ? 'வழக்கமான பதிவை நிறுத்தி, உடனடியாக அவசர சிகிச்சைப் பிரிவிற்குத் தெரிவிக்கவும்.'
        : payload.language === 'hi'
        ? 'नियमित प्रक्रिया रोकें और तुरंत आपातकालीन चिकित्सा दल को सूचित करें।'
        : 'Halt routine interview and alert emergency response immediately.';

    // Map to HistoryStepResponse structure
    return {
      nextQuestion: data.question || (data.status === 'COMPLETE' ? completeMsg : continueFallbackMsg),
      audioPromptKey: "q_turn",
      touchOptions: (data.quick_options || []).map((opt: string) => ({ label: opt, value: opt })),
      extractedFields: data.clinical_state || {},
      isComplete: data.status === 'COMPLETE',
      redFlag: {
        triggered: data.status === 'RED_FLAG',
        severity: (data.status === 'RED_FLAG' ? 'EMERGENCY' : 'NORMAL') as ('NORMAL' | 'EMERGENCY'),
        keywordsFound: data.red_flags || [],
        actionRequired: data.status === 'RED_FLAG' ? emergencyActionMsg : undefined
      },
      progressPercentage: data.status === 'COMPLETE' ? 100 : Math.min(20 + payload.currentStep * 15, 90),
      aiProvider: data.ai_provider || 'clinical-nlp-fallback'
    };
  },

  async resetHistory(patientId: string, encounterId?: string) {
    const res = await fetch(`${API_BASE}/history/reset`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ patientId, encounterId })
    });
    return res.json();
  },

  // Documents & OCR
  async uploadDocument(file: File, patientId: string, fileType: string): Promise<MedicalDocument> {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('patientId', patientId);
    formData.append('fileType', fileType);

    const res = await fetch(`${API_BASE}/documents/upload`, {
      method: 'POST',
      body: formData
    });
    return res.json();
  },

  async getDocuments(patientId: string): Promise<MedicalDocument[]> {
    const res = await fetch(`${API_BASE}/documents/${patientId}`);
    return res.json();
  },

  async deleteDocument(documentId: string): Promise<any> {
    const res = await fetch(`${API_BASE}/documents/${documentId}`, {
      method: 'DELETE'
    });
    return res.json();
  },

  // Clinical Summary
  async generateSummary(patientId: string, encounterId: string, mode: MedicalMode, language: Language): Promise<IntakeSummary> {
    const res = await fetch(`${API_BASE}/summary/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ patientId, encounterId, mode, language })
    });
    return res.json();
  },

  async getSummary(patientId: string): Promise<IntakeSummary> {
    const res = await fetch(`${API_BASE}/summary/${patientId}`);
    return res.json();
  },

  async confirmSummary(payload: {
    summaryId: string;
    doctorId: string;
    doctorName: string;
    verified: boolean;
    editedChiefComplaint?: string;
    editedHpi?: string;
    clinicalNotes?: string;
  }) {
    const res = await fetch(`${API_BASE}/summary/confirm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    return res.json();
  },

  // Doctor Encounters & Access Control
  async getDoctorEncounters(): Promise<DoctorEncounter[]> {
    const res = await fetch(`${API_BASE}/doctor/encounters`);
    return res.json();
  },

  async getEncounterDetails(encounterId: string) {
    const res = await fetch(`${API_BASE}/doctor/encounters/${encounterId}`);
    return res.json();
  },

  async requestPatientAccess(encounterId: string, doctorId: string, patientId: string) {
    const res = await fetch(`${API_BASE}/access/request`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ encounterId, doctorId, patientId })
    });
    return res.json();
  },

  async respondAccessRequest(requestId: string, patientId: string, status: 'APPROVED' | 'DENIED') {
    const res = await fetch(`${API_BASE}/access/respond`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ requestId, patientId, status })
    });
    return res.json();
  },

  async getAccessStatus(patientId: string): Promise<AccessRequestStatus> {
    const res = await fetch(`${API_BASE}/access/status/${patientId}`);
    return res.json();
  },

  // Audit Logs
  async getAuditLogs() {
    const res = await fetch(`${API_BASE}/audit/logs`);
    return res.json();
  }
};
