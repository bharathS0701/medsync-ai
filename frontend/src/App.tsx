import React, { useState, useEffect } from 'react';
import { Header } from './components/common/Header';
import { ProgressIndicator } from './components/common/ProgressIndicator';
import { AbhaVerification } from './components/intake/AbhaVerification';
import { ConsentScreen } from './components/intake/ConsentScreen';
import { AIConversation } from './components/intake/AIConversation';
import { DocumentUploader } from './components/documents/DocumentUploader';
import { DocumentList } from './components/documents/DocumentList';
import { MedicalRecordViewer } from './components/documents/MedicalRecordViewer';
import { SummaryCard } from './components/summary/SummaryCard';
import { PrintableSummary } from './components/summary/PrintableSummary';
import { DoctorLogin } from './components/doctor/DoctorLogin';
import { DoctorDashboard } from './components/doctor/DoctorDashboard';
import { PatientWaitingRoom } from './components/patient/PatientWaitingRoom';
import { PatientDocumentsView } from './components/patient/PatientDocumentsView';
import { useMode } from './context/ModeContext';
import { useLanguage } from './context/LanguageContext';
import { useAuth } from './context/AuthContext';
import { api } from './services/api';
import { MedicalDocument, IntakeSummary } from './types';
import {
  Stethoscope,
  Leaf,
  Mic,
  FileText,
  Shield,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  Lock,
  Printer,
  ChevronRight,
  Activity
} from 'lucide-react';

export const AppContent: React.FC = () => {
  const { mode, isAyush, themeClasses } = useMode();
  const { t, language } = useLanguage();
  const {
    currentView,
    setCurrentView,
    patientStep,
    setPatientStep,
    patient,
    doctor,
    activeRole,
    activeEncounterId,
    launchDemoScenario
  } = useAuth();

  const [documents, setDocuments] = useState<MedicalDocument[]>([]);
  const [selectedDoc, setSelectedDoc] = useState<MedicalDocument | null>(null);
  const [summary, setSummary] = useState<IntakeSummary | null>(null);
  const [loadingSummary, setLoadingSummary] = useState(false);
  const [showPrintView, setShowPrintView] = useState(false);

  // Fetch patient docs & summary when on corresponding steps
  useEffect(() => {
    if (patientStep === 'documents' || patientStep === 'summary') {
      const pId = patient?.patientId || 'P1045';
      api.getDocuments(pId).then(setDocuments).catch(console.error);
    }
  }, [patientStep, patient]);

  const loadSummaryData = async () => {
    setLoadingSummary(true);
    try {
      const pId = patient?.patientId || 'P1045';
      const sum = await api.generateSummary(pId, activeEncounterId || 'E2026-001', mode, language);
      setSummary(sum);
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingSummary(false);
    }
  };

  useEffect(() => {
    if (patientStep === 'summary') {
      loadSummaryData();
    }
  }, [patientStep, mode, language]);

  return (
    <div className="min-h-screen flex flex-col overflow-x-hidden bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      
      {/* Universal Header */}
      <Header />

      {/* Main App Body */}
      <main className={`flex-1 w-full mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-8 ${
        currentView === 'doctor_portal' ? 'max-w-[92rem]' : 'max-w-7xl'
      }`}>
        
        {/* VIEW 1: LANDING PAGE */}
        {currentView === 'landing' && (
          <div className="space-y-8 sm:space-y-12">
            
            {/* Hero Section */}
            <div className="text-center max-w-3xl mx-auto space-y-5 sm:space-y-6 pt-2 sm:pt-6">
              
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-sm max-w-full">
                <Sparkles className="w-4 h-4 text-amber-500 shrink-0" />
                <span className="text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-200">
                  AI-Powered Pre-Consultation Intake for Indian Healthcare
                </span>
              </div>

              <h1 className="text-4xl sm:text-6xl font-black text-slate-900 dark:text-white tracking-tight leading-none">
                MED<span className={themeClasses.primaryText}>SYNC</span>
              </h1>

              <p className="text-lg sm:text-2xl font-bold text-slate-700 dark:text-slate-200 px-2">
                "{t('app_tagline')}"
              </p>

              <p className="text-sm sm:text-base text-slate-500 dark:text-slate-400 font-medium max-w-2xl mx-auto leading-relaxed px-2">
                {t('hero_subtitle')}
              </p>

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 sm:gap-4 pt-1 sm:pt-2 max-w-md sm:max-w-none mx-auto">
                <button
                  type="button"
                  onClick={() => {
                    setCurrentView('patient_flow');
                    setPatientStep('identify');
                  }}
                  className={`w-full sm:w-auto px-6 sm:px-8 py-3.5 sm:py-4 rounded-2xl text-white font-extrabold text-sm sm:text-base shadow-xl flex items-center justify-center gap-2 transition-all duration-300 transform hover:-translate-y-0.5 ${
                    isAyush ? 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-200 dark:shadow-emerald-950/60' : 'bg-blue-600 hover:bg-blue-700 shadow-blue-200 dark:shadow-blue-950/60'
                  }`}
                >
                  <span>{t('start_intake')}</span>
                  <ArrowRight className="w-5 h-5 shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => setCurrentView('doctor_portal')}
                  className="w-full sm:w-auto px-6 sm:px-8 py-3.5 sm:py-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 font-bold text-sm sm:text-base shadow-md transition-all flex items-center justify-center gap-2"
                >
                  <Stethoscope className="w-5 h-5 text-slate-600 dark:text-slate-400 shrink-0" />
                  <span>{t('doctor_login_btn')}</span>
                </button>
              </div>

              {/* 1-Click Interactive Hackathon Demo Launcher */}
              <div className="pt-1">
                <button
                  type="button"
                  onClick={launchDemoScenario}
                  className="inline-flex items-center justify-center gap-2 px-4 sm:px-5 py-2.5 rounded-2xl bg-amber-50 dark:bg-amber-950/50 hover:bg-amber-100 dark:hover:bg-amber-900/60 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-xs sm:text-sm font-bold shadow-sm transition-colors max-w-full text-center"
                >
                  <Sparkles className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                  <span>Interactive Test: Launch Stomach Pain (3 Days) Intake Demo</span>
                  <ChevronRight className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                </button>
              </div>

            </div>

            {/* 3 Core Pillars */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6 max-w-5xl mx-auto">
              
              <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 sm:p-8 border border-slate-200 dark:border-slate-800 shadow-md space-y-3 hover:shadow-lg transition-all">
                <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${
                  isAyush ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-400' : 'bg-blue-100 dark:bg-blue-950/70 text-blue-700 dark:text-blue-400'
                }`}>
                  <Mic className="w-6 h-6" />
                </div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  {t('feature_voice')}
                </h3>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium leading-relaxed">
                  {t('feature_voice_desc')}
                </p>
              </div>

              <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 sm:p-8 border border-slate-200 dark:border-slate-800 shadow-md space-y-3 hover:shadow-lg transition-all">
                <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${
                  isAyush ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-400' : 'bg-blue-100 dark:bg-blue-950/70 text-blue-700 dark:text-blue-400'
                }`}>
                  <FileText className="w-6 h-6" />
                </div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  {t('feature_records')}
                </h3>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium leading-relaxed">
                  {t('feature_records_desc')}
                </p>
              </div>

              <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 sm:p-8 border border-slate-200 dark:border-slate-800 shadow-md space-y-3 hover:shadow-lg transition-all">
                <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${
                  isAyush ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-400' : 'bg-blue-100 dark:bg-blue-950/70 text-blue-700 dark:text-blue-400'
                }`}>
                  <Stethoscope className="w-6 h-6" />
                </div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  {t('feature_summary')}
                </h3>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium leading-relaxed">
                  {t('feature_summary_desc')}
                </p>
              </div>

            </div>

            {/* Medical Modes Explainer Bar */}
            <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 sm:p-8 border border-slate-200 dark:border-slate-800 shadow-sm max-w-5xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4 sm:gap-6">
              <div className="space-y-1 text-center md:text-left">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">Two Dedicated Clinical Modes</span>
                <h4 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">Modern Medicine (Allopathy) & AYUSH Ontologies</h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Switch seamlessly with adapted color palettes, questions, and parameters (Prakriti, Agni, Koshtha).</p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2.5 shrink-0">
                <span className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-blue-50 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 border border-blue-200 dark:border-blue-800 whitespace-nowrap">
                  🩺 Modern Medicine
                </span>
                <span className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 whitespace-nowrap">
                  🌿 AYUSH Systems
                </span>
              </div>
            </div>

          </div>
        )}

        {/* VIEW 2: PATIENT INTAKE FLOW */}
        {currentView === 'patient_flow' && (
          <div className="space-y-6">
            
            {/* Step Progress Tracker */}
            <ProgressIndicator
              currentStep={patientStep}
              onStepClick={(step) => setPatientStep(step)}
            />

            {/* Step 1: ABHA Identification */}
            {patientStep === 'identify' && <AbhaVerification />}

            {/* Step 2: Consent Screen */}
            {patientStep === 'consent' && <ConsentScreen />}

            {/* Step 3: AI Conversational Clinical History */}
            {patientStep === 'history' && <AIConversation />}

            {/* Step 4: Medical Documents & OCR Upload */}
            {patientStep === 'documents' && (
              <div className="max-w-4xl mx-auto space-y-6">
                <DocumentUploader
                  onDocumentUploaded={(newDoc) => {
                    setDocuments(prev => [newDoc, ...prev]);
                  }}
                />

                <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 sm:p-8 border border-slate-200 dark:border-slate-800 shadow-xl space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                    <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                      Uploaded Documents ({documents.length})
                    </h3>
                    <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 w-full sm:w-auto">
                      <button
                        type="button"
                        onClick={() => setPatientStep('records')}
                        className="flex-1 sm:flex-initial px-4 py-2.5 sm:py-2 rounded-xl text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 font-bold text-xs whitespace-nowrap transition-colors"
                      >
                        <span>View All My Records</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPatientStep('summary')}
                        className={`flex-1 sm:flex-initial px-5 py-2.5 sm:py-2 rounded-xl text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 whitespace-nowrap shadow-md ${
                          isAyush ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-blue-600 hover:bg-blue-700'
                        }`}
                      >
                        <span>Proceed to Summary</span>
                        <ArrowRight className="w-4 h-4 shrink-0" />
                      </button>
                    </div>
                  </div>

                  <DocumentList
                    documents={documents}
                    onSelectDocument={(doc) => setSelectedDoc(doc)}
                    onDeleteDocument={async (id) => {
                      await api.getDocuments(patient?.patientId || 'P1045');
                      setDocuments(prev => prev.filter(d => d.documentId !== id));
                    }}
                  />
                </div>
              </div>
            )}

            {/* Step 5: My Medical Records & Uploads */}
            {patientStep === 'records' && (
              <PatientDocumentsView />
            )}

            {/* Step 6: Clinical Intake Summary */}
            {patientStep === 'summary' && (
              <div className="max-w-4xl mx-auto space-y-6">
                {showPrintView && summary ? (
                  <PrintableSummary summary={summary} onBack={() => setShowPrintView(false)} />
                ) : (
                  <>
                    {loadingSummary ? (
                      <div className="bg-white dark:bg-slate-900 rounded-3xl p-12 text-center border border-slate-200 dark:border-slate-800">
                        <Activity className="w-8 h-8 text-blue-600 dark:text-blue-400 animate-spin mx-auto mb-3" />
                        <p className="font-bold text-slate-700 dark:text-slate-200">Structuring clinical history & OCR findings...</p>
                      </div>
                    ) : summary ? (
                      <div className="space-y-6">
                        <SummaryCard summary={summary} />

                        {/* Summary Bottom Actions */}
                        <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
                          <button
                            onClick={() => setShowPrintView(true)}
                            className="w-full sm:w-auto px-6 py-3 bg-slate-800 hover:bg-slate-900 dark:bg-slate-700 dark:hover:bg-slate-600 text-white font-bold text-xs sm:text-sm rounded-xl shadow-md transition-all flex items-center justify-center space-x-2"
                          >
                            <Printer className="w-4 h-4" />
                            <span>{t('print_save_pdf')}</span>
                          </button>

                          <button
                            onClick={() => setPatientStep('waiting')}
                            className={`w-full sm:w-auto px-8 py-3 rounded-2xl text-white font-extrabold text-sm sm:text-base flex items-center justify-center space-x-2 shadow-lg transition-all ${
                              isAyush ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-blue-600 hover:bg-blue-700'
                            }`}
                          >
                            <span>{t('proceed_to_waiting')}</span>
                            <ArrowRight className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ) : null}
                  </>
                )}
              </div>
            )}

            {/* Step 6: Patient Waiting Room & Real-time Doctor Access Approval */}
            {patientStep === 'waiting' && <PatientWaitingRoom />}

          </div>
        )}

        {/* VIEW 3: DOCTOR PORTAL */}
        {currentView === 'doctor_portal' && (
          <div>
            {activeRole === 'DOCTOR' ? (
              <DoctorDashboard />
            ) : (
              <DoctorLogin />
            )}
          </div>
        )}

      </main>

      {/* Side-by-Side Modal for Document Inspection */}
      {selectedDoc && (
        <MedicalRecordViewer
          document={selectedDoc}
          onClose={() => setSelectedDoc(null)}
        />
      )}

      {/* Footer */}
      <footer className="mt-auto border-t border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 py-6 text-center text-xs text-slate-500 dark:text-slate-400 font-medium transition-colors">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>MedSync © 2026 • AI Pre-Consultation Clinical Intake Platform</span>
          <span className="text-[11px] text-slate-400 dark:text-slate-500 font-semibold">
            ABDM Sandbox Adapter • Google Gemini AI • AYUSH & Allopathy
          </span>
        </div>
      </footer>

    </div>
  );
};

export const App: React.FC = () => {
  return <AppContent />;
};

export default App;
