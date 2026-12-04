import React, { useState, useEffect } from 'react';
import {
  Users,
  Stethoscope,
  ShieldCheck,
  ShieldAlert,
  Clock,
  CheckCircle2,
  XCircle,
  FileText,
  Activity,
  Pill,
  FileUp,
  Eye,
  Edit3,
  Check,
  Lock,
  Sparkles,
  RefreshCw,
  Printer
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useMode } from '../../context/ModeContext';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import {
  DoctorEncounter,
  IntakeSummary,
  MedicalDocument,
  AuthorizedRecord,
  AccessRequestStatus
} from '../../types';
import { SummaryCard } from '../summary/SummaryCard';
import { MedicalTimeline } from '../summary/MedicalTimeline';
import { MedicalRecordViewer } from '../documents/MedicalRecordViewer';
import { PrintableSummary } from '../summary/PrintableSummary';

export const DoctorDashboard: React.FC = () => {
  const { t } = useLanguage();
  const { isAyush, themeClasses } = useMode();
  const { doctor } = useAuth();

  const [encounters, setEncounters] = useState<DoctorEncounter[]>([]);
  const [selectedEncounterId, setSelectedEncounterId] = useState<string>('E2026-001');
  const [selectedEncounter, setSelectedEncounter] = useState<DoctorEncounter | null>(null);
  
  const [accessStatus, setAccessStatus] = useState<AccessRequestStatus | null>(null);
  const [summary, setSummary] = useState<IntakeSummary | null>(null);
  const [documents, setDocuments] = useState<MedicalDocument[]>([]);
  const [authorizedRecords, setAuthorizedRecords] = useState<AuthorizedRecord[]>([]);
  
  const [loading, setLoading] = useState(false);
  const [requestingAccess, setRequestingAccess] = useState(false);
  const [confirming, setConfirming] = useState(false);
  
  const [activeInspectDoc, setActiveInspectDoc] = useState<MedicalDocument | null>(null);
  const [showPrintModal, setShowPrintModal] = useState(false);

  // Load encounter queue
  const loadEncounters = async () => {
    try {
      const list = await api.getDoctorEncounters();
      setEncounters(list);
      if (!selectedEncounter && list.length > 0) {
        setSelectedEncounterId(list[0].encounterId);
        setSelectedEncounter(list[0]);
      }
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    loadEncounters();
  }, []);

  // Poll encounter details & access status
  const fetchEncounterBundle = async () => {
    if (!selectedEncounterId) return;
    try {
      const bundle = await api.getEncounterDetails(selectedEncounterId);
      if (bundle) {
        setSelectedEncounter(bundle.encounter);
        if (bundle.summary) setSummary(bundle.summary);
        if (bundle.documents) setDocuments(bundle.documents);
        if (bundle.authorizedRecords) setAuthorizedRecords(bundle.authorizedRecords);
        
        // Also fetch live access request status
        const acc = await api.getAccessStatus(bundle.patient.patientId || 'P1045');
        setAccessStatus(acc);
      }
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    fetchEncounterBundle();
    const interval = setInterval(fetchEncounterBundle, 2500);
    return () => clearInterval(interval);
  }, [selectedEncounterId]);

  const handleRequestAccess = async () => {
    if (!selectedEncounter) return;
    setRequestingAccess(true);
    try {
      await api.requestPatientAccess(
        selectedEncounter.encounterId,
        doctor?.doctorId || 'DOC-001',
        selectedEncounter.patientId
      );
      await fetchEncounterBundle();
    } catch (e) {
      console.error(e);
    } finally {
      setRequestingAccess(false);
    }
  };

  const handleSaveEdits = async (editedComplaint: string, editedHpi: string, doctorNotes: string) => {
    if (!summary) return;
    try {
      await api.confirmSummary({
        summaryId: summary.summaryId,
        doctorId: doctor?.doctorId || 'DOC-001',
        doctorName: doctor?.name || 'Dr. Rajesh Sharma',
        verified: false,
        editedChiefComplaint: editedComplaint,
        editedHpi: editedHpi,
        clinicalNotes: doctorNotes
      });
      fetchEncounterBundle();
    } catch (e) {
      console.error(e);
    }
  };

  const handleConfirmConsultation = async () => {
    if (!summary) return;
    setConfirming(true);
    try {
      await api.confirmSummary({
        summaryId: summary.summaryId,
        doctorId: doctor?.doctorId || 'DOC-001',
        doctorName: doctor?.name || 'Dr. Rajesh Sharma',
        verified: true,
        clinicalNotes: summary.doctorNotes || "Patient examined. Correlated clinical intake history with physical examination."
      });
      fetchEncounterBundle();
      loadEncounters();
    } catch (e) {
      console.error(e);
    } finally {
      setConfirming(false);
    }
  };

  const isApproved = accessStatus?.status === 'APPROVED' || selectedEncounter?.accessStatus === 'APPROVED';
  const isPending = accessStatus?.status === 'REQUESTED' || selectedEncounter?.accessStatus === 'REQUESTED';

  if (showPrintModal && summary) {
    return <PrintableSummary summary={summary} onBack={() => setShowPrintModal(false)} />;
  }

  return (
    <div className="w-full space-y-5 sm:space-y-6">
      
      {/* Doctor Top Header Banner */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-4 sm:p-6 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 transition-colors">
        <div className="flex items-center space-x-3.5 min-w-0">
          <div className={`p-3 rounded-2xl text-white shadow-md shrink-0 ${isAyush ? 'bg-emerald-600' : 'bg-blue-600'}`}>
            <Stethoscope className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight truncate">
                {doctor?.name || 'Dr. Rajesh Sharma, MD'}
              </h2>
              <span className={`text-[11px] font-bold uppercase px-2.5 py-0.5 rounded-full whitespace-nowrap ${themeClasses.badgeBg} ${themeClasses.badgeText}`}>
                {doctor?.department || 'General Medicine'}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium truncate">
              {doctor?.hospital || 'Max Super Speciality Hospital'} • OPD Consultation Room 04
            </p>
          </div>
        </div>

        {/* Quick Encounter Status */}
        <div className="flex items-center space-x-2.5 self-end sm:self-center shrink-0">
          <button
            type="button"
            onClick={fetchEncounterBundle}
            className="p-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl text-slate-600 dark:text-slate-300 transition-colors"
            title="Refresh Queue"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          {summary && isApproved && (
            <button
              type="button"
              onClick={() => setShowPrintModal(true)}
              className="inline-flex items-center space-x-1.5 px-4 py-2.5 bg-slate-800 hover:bg-slate-900 dark:bg-slate-700 dark:hover:bg-slate-600 text-white text-xs font-bold rounded-xl shadow-sm transition-all whitespace-nowrap"
            >
              <Printer className="w-4 h-4" />
              <span>Print Intake</span>
            </button>
          )}
        </div>
      </div>

      {/* Responsive Hospital Grid: 1 col mobile -> 4+8 col laptop (lg) -> 3+6+3 col desktop (xl) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 xl:gap-6 items-start">
        
        {/* Left Column: Encounter / Patient Queue */}
        <div className="lg:col-span-4 xl:col-span-3 bg-white dark:bg-slate-900 rounded-3xl p-4 sm:p-5 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4 transition-colors">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                {t('doctor_queue')}
              </h3>
              <p className="text-[11px] text-slate-400 dark:text-slate-500 font-medium">{t('doctor_queue_sub')}</p>
            </div>
            <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 whitespace-nowrap">
              {encounters.length} Active
            </span>
          </div>

          <div className="flex lg:flex-col gap-2.5 overflow-x-auto lg:overflow-visible pb-1 lg:pb-0 no-scrollbar">
            {encounters.map((enc) => {
              const isSelected = enc.encounterId === selectedEncounterId;
              const encApproved = enc.accessStatus === 'APPROVED';

              return (
                <div
                  key={enc.encounterId}
                  onClick={() => {
                    setSelectedEncounterId(enc.encounterId);
                    setSelectedEncounter(enc);
                  }}
                  className={`min-w-[230px] sm:min-w-[260px] lg:min-w-0 p-3.5 rounded-2xl border transition-all cursor-pointer select-none ${
                    isSelected
                      ? `${isAyush ? 'bg-emerald-50/70 dark:bg-emerald-950/40 border-emerald-400 dark:border-emerald-700 ring-2 ring-emerald-500/20' : 'bg-blue-50/70 dark:bg-blue-950/40 border-blue-400 dark:border-blue-700 ring-2 ring-blue-500/20'} shadow-sm`
                      : 'bg-slate-50/70 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 hover:bg-slate-100/70 dark:hover:bg-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-black text-slate-900 dark:text-white">
                      Token #{enc.tokenNumber}
                    </span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      encApproved
                        ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300'
                        : enc.accessStatus === 'REQUESTED'
                        ? 'bg-amber-100 dark:bg-amber-950/70 text-amber-900 dark:text-amber-300'
                        : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                    }`}>
                      {encApproved ? 'Approved' : enc.accessStatus === 'REQUESTED' ? 'Pending' : 'Locked'}
                    </span>
                  </div>

                  <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                    {enc.patientName}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium truncate mt-0.5">
                    {enc.chiefComplaintSummary || "Clinical intake completed"}
                  </p>

                  <div className="flex items-center space-x-2 mt-2 pt-2 border-t border-slate-200/60 dark:border-slate-700/60 text-[10px] text-slate-400 dark:text-slate-500">
                    <span>ABHA: {enc.abhaNumber}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Center Column: Clinical Intake Summary & Access Control */}
        <div className="lg:col-span-8 xl:col-span-6 space-y-6">
          
          {/* Access Request Status Control Card */}
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm transition-colors">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  Consent-Based Patient Access Control
                </span>
                <h4 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center space-x-2">
                  <span>Encounter {selectedEncounter?.encounterId} (Token {selectedEncounter?.tokenNumber})</span>
                </h4>
              </div>

              {/* Status & Actions */}
              <div>
                {isApproved ? (
                  <div className="flex items-center space-x-2">
                    <span className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-100 dark:bg-emerald-950/70 text-emerald-900 dark:text-emerald-300">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      <span>{t('access_approved_badge')}</span>
                    </span>
                  </div>
                ) : isPending ? (
                  <div className="flex items-center space-x-2">
                    <span className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-amber-100 dark:bg-amber-950/70 text-amber-900 dark:text-amber-300 animate-pulse">
                      <Clock className="w-4 h-4 text-amber-600" />
                      <span>{t('access_pending_approval')}</span>
                    </span>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={requestingAccess}
                    onClick={handleRequestAccess}
                    className={`inline-flex items-center space-x-1.5 px-4 py-2 text-white font-bold text-xs sm:text-sm rounded-xl shadow-md transition-all ${
                      isAyush ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-blue-600 hover:bg-blue-700'
                    }`}
                  >
                    <Lock className="w-4 h-4" />
                    <span>{requestingAccess ? 'Requesting...' : t('request_patient_access_btn')}</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* If Access is Approved: Render SummaryCard + Verification Actions */}
          {isApproved && summary ? (
            <div className="space-y-6">
              <SummaryCard
                summary={summary}
                isDoctorView={true}
                onSaveEdits={handleSaveEdits}
              />

              {/* Physician Final Verification Bar */}
              <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 sm:p-6 border border-slate-200 dark:border-slate-800 shadow-xl flex flex-col sm:flex-row items-center justify-between gap-4">
                <div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">Physician Verification Sign-off</h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Confirm intake history and continue into physical examination.</p>
                </div>

                <button
                  type="button"
                  disabled={confirming}
                  onClick={handleConfirmConsultation}
                  className={`w-full sm:w-auto px-6 py-3 rounded-2xl text-white font-extrabold text-xs sm:text-sm flex items-center justify-center space-x-2 shadow-lg transition-all ${
                    summary.verifiedByDoctor
                      ? 'bg-slate-800 hover:bg-slate-900 dark:bg-slate-700 dark:hover:bg-slate-600'
                      : isAyush
                      ? 'bg-emerald-600 hover:bg-emerald-700'
                      : 'bg-blue-600 hover:bg-blue-700'
                  }`}
                >
                  <Check className="w-4 h-4" />
                  <span>{summary.verifiedByDoctor ? 'Re-confirm Verification' : t('confirm_and_continue')}</span>
                </button>
              </div>
            </div>
          ) : (
            /* Protected Locked Placeholder */
            <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-12 border border-slate-200 dark:border-slate-800 text-center space-y-4 shadow-sm">
              <div className="w-16 h-16 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 flex items-center justify-center mx-auto">
                <Lock className="w-8 h-8" />
              </div>
              <h3 className="text-lg font-black text-slate-800 dark:text-white">
                Protected Patient Health Information
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
                Under ABDM and DISHA privacy frameworks, patient clinical intake summaries and medical documents require direct patient consent for every consultation encounter.
              </p>
              {!isPending && (
                <button
                  onClick={handleRequestAccess}
                  className={`mt-4 px-6 py-3 rounded-2xl text-white font-bold text-xs sm:text-sm shadow-md ${
                    isAyush ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-blue-600 hover:bg-blue-700'
                  }`}
                >
                  {t('request_patient_access_btn')}
                </button>
              )}
            </div>
          )}

        </div>

        {/* Right Column: Uploaded Documents & ABDM Longitudinal Records */}
        <div className="lg:col-span-12 xl:col-span-3 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-1 gap-5 sm:gap-6">
          
          {/* Uploaded Documents & OCR Extract Box */}
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                Uploaded Records ({documents.length})
              </h3>
              <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded-full">
                OCR Parsed
              </span>
            </div>

            {isApproved ? (
              documents.length > 0 ? (
                <div className="space-y-3">
                  {documents.map((doc) => (
                    <div
                      key={doc.documentId}
                      className="p-3 bg-slate-50 dark:bg-slate-800/70 rounded-2xl border border-slate-200 dark:border-slate-700 text-xs space-y-2"
                    >
                      <div className="flex items-start justify-between">
                        <span className="font-bold text-slate-900 dark:text-white truncate block">
                          {doc.fileName}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="capitalize">{doc.fileType.replace('_', ' ')}</span>
                        <button
                          onClick={() => setActiveInspectDoc(doc)}
                          className="font-bold text-blue-600 dark:text-blue-400 hover:underline flex items-center space-x-1"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Inspect OCR</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400 dark:text-slate-500 text-center py-4">No documents uploaded by patient.</p>
              )
            ) : (
              <p className="text-xs text-slate-400 dark:text-slate-500 text-center py-4">Access required to view documents.</p>
            )}
          </div>

          {/* Longitudinal ABDM Timeline */}
          {isApproved && (
            <MedicalTimeline
              records={authorizedRecords}
              todayComplaint={summary?.chiefComplaint}
            />
          )}

        </div>

      </div>

      {/* Side by Side Modal */}
      {activeInspectDoc && (
        <MedicalRecordViewer
          document={activeInspectDoc}
          onClose={() => setActiveInspectDoc(null)}
        />
      )}

    </div>
  );
};
