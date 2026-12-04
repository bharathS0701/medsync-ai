export type MedicalMode = 'allopathy' | 'ayush';
export type Language = 'en' | 'hi' | 'ta';
export type UserRole = 'PATIENT' | 'DOCTOR' | 'ADMIN';

export interface PatientInfo {
  patientId: string;
  abhaNumber: string;
  abhaAddress: string;
  name: string;
  gender: string;
  age: number;
  phone: string;
  language: Language;
  mode: MedicalMode;
  verified?: boolean;
}

export interface DoctorInfo {
  doctorId: string;
  name: string;
  qualification: string;
  department: string;
  hospital: string;
  token?: string;
}

export interface RedFlagAlert {
  triggered: boolean;
  severity: 'NORMAL' | 'EMERGENCY';
  message?: string;
  actionRequired?: string;
  keywordsFound: string[];
}

export interface TouchOption {
  label: string;
  value: string;
}

export interface StructuredClinicalFields {
  chiefComplaint?: string;
  duration?: string;
  location?: string;
  character?: string;
  severity?: string;
  timing?: string;
  aggravatingFactors?: string;
  relievingFactors?: string;
  associatedSymptoms: string[];
  pastMedicalHistory: string[];
  pastSurgicalHistory: string[];
  medications: string[];
  allergies: string[];
  familyHistory?: string;
  personalHistory?: string;
  reviewOfSystems?: string;
  patientReportedDetails?: string;

  // AYUSH Specific
  prakriti?: string;
  vikriti?: string;
  sara?: string;
  samhanana?: string;
  pramana?: string;
  satmya?: string;
  sattva?: string;
  aharaShakti?: string;
  vyayamaShakti?: string;
  vaya?: string;
  aharaVihara?: string;
  nidana?: string;
  agni?: string;
  koshtha?: string;
}

export interface ChatMessage {
  id: string;
  sender: 'ai' | 'patient';
  text: string;
  timestamp: string;
  inputType?: 'voice' | 'touch' | 'text';
  touchOptions?: TouchOption[];
  redFlag?: RedFlagAlert;
}

export interface ExtractedLabValue {
  testName: string;
  resultValue: string;
  unit?: string;
  referenceRange?: string;
  status?: string;
}

export interface ExtractedMedication {
  drugName: string;
  dosage?: string;
  frequency?: string;
  duration?: string;
}

export interface MedicalDocument {
  documentId: string;
  patientId: string;
  fileName: string;
  fileType: 'prescription' | 'lab_report' | 'discharge_summary' | 'x_ray' | 'other';
  fileUrl: string;
  uploadedAt: string;
  ocrStatus: 'completed' | 'processing' | 'failed';
  ocrRawText?: string;
  extractedMedications: ExtractedMedication[];
  extractedLabValues: ExtractedLabValue[];
  diagnosesMentioned: string[];
  isImageOnly?: boolean;
  disclaimer: string;
}

export interface AuthorizedRecord {
  recordId: string;
  type: string;
  title: string;
  facility: string;
  doctor?: string;
  date: string;
  diagnosis?: string;
  keyFindings?: string;
  medications?: any[];
  tests?: any[];
  details?: string;
  source: string;
  isMock: boolean;
}

export interface IntakeSummary {
  summaryId: string;
  patientId: string;
  encounterId: string;
  patientName: string;
  abhaNumber: string;
  mode: MedicalMode;
  generatedAt: string;
  verifiedByDoctor: boolean;
  verifiedByDoctorId?: string;
  verifiedByDoctorName?: string;
  verifiedAt?: string;
  doctorNotes?: string;
  disclaimer: string;
  chiefComplaint: string;
  historyOfPresentIllness: string;
  duration: string;
  location?: string;
  severity?: string;
  pastMedicalHistory: string[];
  pastSurgicalHistory: string[];
  currentMedications: string[];
  knownAllergies: string[];
  familyHistory?: string;
  personalHistory?: string;
  reviewOfSystems?: string;
  ayushParameters?: Record<string, any>;
  uploadedDocumentsSummary: any[];
  authorizedRecordsSummary: any[];
}

export interface DoctorEncounter {
  encounterId: string;
  tokenNumber: string;
  patientId: string;
  patientName: string;
  abhaNumber: string;
  department: string;
  mode: MedicalMode;
  status: 'WAITING_FOR_CONSULTATION' | 'INTAKE_IN_PROGRESS' | 'INTAKE_COMPLETED' | 'CONSULTATION_IN_PROGRESS' | 'COMPLETED';
  intakeCompleted: boolean;
  accessStatus: 'NOT_REQUESTED' | 'REQUESTED' | 'APPROVED' | 'DENIED';
  chiefComplaintSummary: string;
  createdAt: string;
}

export interface AccessRequestStatus {
  requestId: string;
  encounterId: string;
  doctorId: string;
  doctorName: string;
  doctorDepartment: string;
  patientId: string;
  status: 'NOT_REQUESTED' | 'REQUESTED' | 'APPROVED' | 'DENIED' | 'REVOKED';
  purpose?: string;
  requestedAt?: string;
  respondedAt?: string;
}
