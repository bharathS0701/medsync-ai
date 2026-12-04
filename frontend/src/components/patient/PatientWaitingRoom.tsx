import React, { useState, useEffect } from 'react';
import { Clock, ShieldCheck, UserCheck, Stethoscope, CheckCircle2, XCircle, FileText, Printer, AlertCircle, Sparkles, RefreshCw } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useMode } from '../../context/ModeContext';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import { AccessRequestStatus, IntakeSummary } from '../../types';
import { PrintableSummary } from '../summary/PrintableSummary';

export const PatientWaitingRoom: React.FC = () => {
  const { t } = useLanguage();
  const { isAyush, themeClasses } = useMode();
  const { patient, setPatientStep } = useAuth();

  const [accessStatus, setAccessStatus] = useState<AccessRequestStatus | null>(null);
  const [summary, setSummary] = useState<IntakeSummary | null>(null);
  const [showPrintView, setShowPrintView] = useState(false);
  const [responding, setResponding] = useState(false);
  const [consentRevoked, setConsentRevoked] = useState(false);

  const patientId = patient?.patientId || 'P1045';

  const fetchStatus = async () => {
    try {
      const statusRes = await api.getAccessStatus(patientId);
      setAccessStatus(statusRes);
      if (!summary) {
        const sumRes = await api.getSummary(patientId);
        setSummary(sumRes);
      }
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    fetchStatus();
    const interval = setInterval(fetchStatus, 2500);
    return () => clearInterval(interval);
  }, [patientId]);

  const handleRespondAccess = async (approved: boolean) => {
    if (!accessStatus?.requestId) return;
    setResponding(true);
    try {
      await api.respondAccessRequest(
        accessStatus.requestId,
        patientId,
        approved ? 'APPROVED' : 'DENIED'
      );
      fetchStatus();
    } catch (e) {
      console.error(e);
    } finally {
      setResponding(false);
    }
  };

  const handleRevoke = async () => {
    if (confirm("Are you sure you want to revoke clinical intake consent? The doctor will no longer have access.")) {
      await api.revokeConsent(patientId);
      setConsentRevoked(true);
      fetchStatus();
    }
  };

  if (showPrintView && summary) {
    return <PrintableSummary summary={summary} onBack={() => setShowPrintView(false)} />;
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      
      {/* Token & Waiting Status Banner */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 border border-slate-200 dark:border-slate-800 shadow-xl text-center transition-colors">
        
        <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 text-xs font-bold mb-4">
          <Clock className="w-3.5 h-3.5 animate-spin" />
          <span>Consultation Queue Active</span>
        </div>

        <div className="flex flex-col items-center justify-center space-y-2">
          <span className="text-xs font-black uppercase tracking-widest text-slate-400 dark:text-slate-500">
            {t('token_label')}
          </span>
          <span className={`text-5xl sm:text-6xl font-black tracking-tight ${themeClasses.primaryText}`}>
            #247
          </span>
          <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
            Department of General Medicine (OPD Counter 04)
          </p>
          <p className="text-xs text-slate-400 dark:text-slate-500">
            Patient: {patient?.name || 'Ramesh Kumar'} • ABHA: {patient?.abhaNumber || 'DEMO-ABHA-1045'}
          </p>
        </div>

        {/* Status Pills */}
        <div className="mt-6 pt-6 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-center gap-3">
          <span className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>AI Clinical Intake Completed</span>
          </span>

          <span className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-blue-50 dark:bg-blue-950/50 text-blue-800 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
            <ShieldCheck className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <span>ABDM Identity Linked</span>
          </span>
        </div>

      </div>

      {/* Real-Time Doctor Access Request Modal / Prompt */}
      {accessStatus?.status === 'REQUESTED' && !consentRevoked && (
        <div className="bg-gradient-to-br from-amber-500 to-amber-600 text-white rounded-3xl p-6 sm:p-8 shadow-2xl border-4 border-amber-300 animate-bounce duration-1000">
          <div className="flex items-start space-x-4">
            <div className="p-3 bg-white/20 rounded-2xl shrink-0">
              <Stethoscope className="w-8 h-8 text-white" />
            </div>
            <div className="flex-1">
              <span className="text-[11px] font-black uppercase tracking-wider bg-white text-amber-900 px-2.5 py-0.5 rounded-full">
                Physician Access Request
              </span>
              <h3 className="text-lg sm:text-xl font-extrabold mt-2 leading-snug">
                {accessStatus.doctorName} ({accessStatus.doctorDepartment || 'General Medicine'}) {t('access_request_prompt')}
              </h3>
              <p className="text-xs text-amber-100 mt-1 font-medium">
                Granting access allows the doctor to view your structured clinical history and uploaded lab reports on their dashboard.
              </p>

              <div className="mt-6 flex flex-col sm:flex-row items-center gap-3">
                <button
                  type="button"
                  disabled={responding}
                  onClick={() => handleRespondAccess(true)}
                  className="w-full sm:w-auto px-6 py-3 bg-white hover:bg-slate-100 text-slate-900 font-extrabold text-sm rounded-2xl shadow-xl transition-all flex items-center justify-center space-x-2 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>{t('allow_access')}</span>
                </button>

                <button
                  type="button"
                  disabled={responding}
                  onClick={() => handleRespondAccess(false)}
                  className="w-full sm:w-auto px-6 py-3 bg-amber-700/80 hover:bg-amber-800 text-white font-bold text-sm rounded-2xl transition-colors flex items-center justify-center space-x-2"
                >
                  <XCircle className="w-4 h-4 text-amber-200" />
                  <span>{t('deny_access')}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Access Status Card if Approved / Denied */}
      {accessStatus?.status === 'APPROVED' && (
        <div className="p-4 sm:p-5 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-3xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center space-x-3">
            <CheckCircle2 className="w-6 h-6 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <div>
              <p className="text-sm font-bold text-emerald-950 dark:text-emerald-200">{t('access_granted_msg')}</p>
              <p className="text-xs text-emerald-700 dark:text-emerald-300">Dr. Rajesh Sharma is reviewing your structured intake.</p>
            </div>
          </div>
          <span className="text-xs font-bold text-emerald-800 dark:text-emerald-200 bg-emerald-200 dark:bg-emerald-900 px-3 py-1 rounded-full shrink-0">
            Active
          </span>
        </div>
      )}

      {accessStatus?.status === 'DENIED' && (
        <div className="p-4 sm:p-5 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 rounded-3xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center space-x-3">
            <XCircle className="w-6 h-6 text-red-600 dark:text-red-400 shrink-0" />
            <div>
              <p className="text-sm font-bold text-red-950 dark:text-red-200">{t('access_denied_msg')}</p>
              <p className="text-xs text-red-700 dark:text-red-300">Doctor cannot view your intake summary without permission.</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => handleRespondAccess(true)}
            className="text-xs font-bold text-red-800 dark:text-red-200 bg-white dark:bg-slate-800 border border-red-300 dark:border-red-700 px-3.5 py-1.5 rounded-xl hover:bg-red-100 dark:hover:bg-red-900/50 shrink-0"
          >
            Allow Now
          </button>
        </div>
      )}

      {/* Actions: View Summary, Print PDF, Revoke */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 sm:p-6 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">Your Intake Records</h4>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Download a copy or review your structured answers.</p>
        </div>

        <div className="flex flex-wrap items-center justify-stretch sm:justify-end gap-2 w-full sm:w-auto">
          {summary && (
            <button
              type="button"
              onClick={() => setShowPrintView(true)}
              className="flex-1 sm:flex-initial inline-flex items-center justify-center space-x-1.5 px-4 py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold whitespace-nowrap rounded-xl transition-all border border-slate-200 dark:border-slate-700"
            >
              <Printer className="w-4 h-4 text-slate-600 dark:text-slate-400 shrink-0" />
              <span>{t('print_save_pdf')}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setPatientStep('summary')}
            className="flex-1 sm:flex-initial inline-flex items-center justify-center space-x-1.5 px-4 py-2.5 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 text-blue-800 dark:text-blue-300 text-xs font-bold whitespace-nowrap rounded-xl transition-all border border-blue-200 dark:border-blue-800"
          >
            <FileText className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
            <span>View Summary</span>
          </button>

          <button
            type="button"
            onClick={handleRevoke}
            className="w-full sm:w-auto px-3 py-2.5 text-xs text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 rounded-xl font-semibold whitespace-nowrap transition-colors text-center"
            title="Revoke Consent"
          >
            Revoke Consent
          </button>
        </div>
      </div>

    </div>
  );
};
