import React, { useState } from 'react';
import { 
  FileText, ShieldAlert, CheckCircle2, Stethoscope, User, Calendar, 
  Pill, AlertCircle, Edit3, Save, Sparkles, Building, Table, Check, X
} from 'lucide-react';
import { IntakeSummary } from '../../types';
import { useLanguage } from '../../context/LanguageContext';
import { useMode } from '../../context/ModeContext';

interface SummaryCardProps {
  summary: IntakeSummary;
  isDoctorView?: boolean;
  onSaveEdits?: (editedComplaint: string, editedHpi: string, doctorNotes: string) => void;
}

interface TableRow {
  id: string;
  parameter: string;
  value: string;
  source: 'Patient' | 'Uploaded Document' | 'Existing Record' | 'AI Extracted' | 'Manual Entry';
  verification: 'Verified' | 'Needs Verification';
}

export const SummaryCard: React.FC<SummaryCardProps> = ({
  summary,
  isDoctorView = false,
  onSaveEdits
}) => {
  const { t } = useLanguage();
  const { isAyush, themeClasses } = useMode();

  const [isEditing, setIsEditing] = useState(false);
  const [complaint, setComplaint] = useState(summary.chiefComplaint);
  const [hpi, setHpi] = useState(summary.historyOfPresentIllness);
  const [notes, setNotes] = useState(summary.doctorNotes || '');

  // Table-ization structured parameters state
  const [tableRows, setTableRows] = useState<TableRow[]>([
    { id: '1', parameter: 'Chief Complaint', value: summary.chiefComplaint, source: 'Patient', verification: 'Verified' },
    { id: '2', parameter: 'Duration / Onset', value: summary.duration, source: 'Patient', verification: 'Verified' },
    { id: '3', parameter: 'Anatomical Location', value: summary.location, source: 'Patient', verification: 'Verified' },
    { id: '4', parameter: 'Severity Score', value: summary.severity, source: 'Patient', verification: 'Verified' },
    { id: '5', parameter: 'Current Medications', value: summary.currentMedications.join(', ') || 'None reported', source: 'Uploaded Document', verification: 'Needs Verification' },
    { id: '6', parameter: 'Known Drug Allergies', value: summary.knownAllergies.join(', ') || 'No known allergies (NKDA)', source: 'Existing Record', verification: 'Verified' },
    { id: '7', parameter: 'Past Medical History', value: summary.pastMedicalHistory.join(', ') || 'None reported', source: 'Existing Record', verification: 'Verified' },
  ]);

  const [editingRowId, setEditingRowId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');

  const handleStartRowEdit = (row: TableRow) => {
    setEditingRowId(row.id);
    setEditValue(row.value);
  };

  const handleSaveRowEdit = (id: string) => {
    setTableRows(prev => prev.map(r => r.id === id ? { ...r, value: editValue, source: 'Manual Entry', verification: 'Verified' } : r));
    setEditingRowId(null);
  };

  const handleToggleVerifyRow = (id: string) => {
    setTableRows(prev => prev.map(r => r.id === id ? { ...r, verification: r.verification === 'Verified' ? 'Needs Verification' : 'Verified' } : r));
  };

  const handleSave = () => {
    if (onSaveEdits) {
      onSaveEdits(complaint, hpi, notes);
    }
    setIsEditing(false);
  };

  return (
    <div className="bg-white dark:bg-slate-900 rounded-3xl p-4 sm:p-8 border border-slate-200 dark:border-slate-800 shadow-xl space-y-5 sm:space-y-6 transition-colors">
      
      {/* Header Banner with Disclaimer */}
      <div className="border-b border-slate-200 dark:border-slate-800 pb-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className={`text-xs font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full ${
                summary.mode === 'ayush' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' : 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300'
              }`}>
                {summary.mode === 'ayush' ? 'AYUSH Intake Summary' : 'Allopathy Clinical Intake'}
              </span>
              {summary.verifiedByDoctor ? (
                <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-emerald-600 text-white flex items-center space-x-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{t('confirmed_badge')}</span>
                </span>
              ) : (
                <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300">
                  Pending Verification
                </span>
              )}
            </div>
            <h2 className="text-lg sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight mt-1.5">
              {t('summary_title')}
            </h2>
          </div>

          {/* Doctor Edit Button */}
          {isDoctorView && (
            <div className="flex items-center space-x-2">
              {isEditing ? (
                <button
                  type="button"
                  onClick={handleSave}
                  className="inline-flex items-center space-x-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-md transition-all"
                >
                  <Save className="w-4 h-4" />
                  <span>Save Changes</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setIsEditing(true)}
                  className="inline-flex items-center space-x-1.5 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold rounded-xl transition-colors border border-slate-200 dark:border-slate-700"
                >
                  <Edit3 className="w-4 h-4" />
                  <span>{t('edit_summary')}</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Safety Disclaimer Callout */}
        <div className="p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 rounded-2xl flex items-center space-x-2 text-xs font-bold text-amber-900 dark:text-amber-200">
          <ShieldAlert className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" />
          <span>{summary.disclaimer}</span>
        </div>
      </div>

      {/* Patient & Encounter Demographics Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 p-3.5 sm:p-4 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200 dark:border-slate-700 text-xs">
        <div className="min-w-0">
          <span className="text-slate-400 font-semibold">{t('patient_name')}</span>
          <p className="font-bold text-slate-900 dark:text-white text-xs sm:text-sm break-words">{summary.patientName}</p>
        </div>
        <div className="min-w-0">
          <span className="text-slate-400 font-semibold">Patient / ABHA ID</span>
          <p className="font-bold text-slate-900 dark:text-white text-xs sm:text-sm break-words">{summary.abhaNumber}</p>
        </div>
        <div className="min-w-0">
          <span className="text-slate-400 font-semibold">Encounter / Token</span>
          <p className="font-bold text-slate-900 dark:text-white text-xs sm:text-sm break-words">{summary.encounterId} (Token 247)</p>
        </div>
        <div className="min-w-0">
          <span className="text-slate-400 font-semibold">Intake Timestamp</span>
          <p className="font-bold text-slate-900 dark:text-white text-xs sm:text-sm break-words">{new Date(summary.generatedAt).toLocaleDateString()}</p>
        </div>
      </div>

      {/* Section 1: Chief Complaint & HPI */}
      <div className="space-y-4">
        
        {/* Chief Complaint */}
        <div className="p-4 bg-slate-50/80 dark:bg-slate-800/40 rounded-2xl border border-slate-200 dark:border-slate-700">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1">
            {t('summary_chief_complaint')}
          </span>
          {isEditing ? (
            <input
              type="text"
              value={complaint}
              onChange={(e) => setComplaint(e.target.value)}
              className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-sm font-bold text-slate-900 dark:text-white"
            />
          ) : (
            <p className="text-base font-extrabold text-slate-900 dark:text-white">
              {summary.chiefComplaint} <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">({summary.duration})</span>
            </p>
          )}
        </div>

        {/* History of Present Illness */}
        <div className="p-4 bg-slate-50/80 dark:bg-slate-800/40 rounded-2xl border border-slate-200 dark:border-slate-700">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1">
            {t('summary_hpi')}
          </span>
          {isEditing ? (
            <textarea
              rows={3}
              value={hpi}
              onChange={(e) => setHpi(e.target.value)}
              className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-900 dark:text-white"
            />
          ) : (
            <p className="text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-200 leading-relaxed">
              {summary.historyOfPresentIllness}
            </p>
          )}
        </div>

      </div>

      {/* Section 2: Table-ization of Structured Clinical Parameters */}
      <div className="space-y-3">
        <div className="flex items-center space-x-2 text-xs font-extrabold text-slate-900 dark:text-white uppercase tracking-wider">
          <Table className="w-4 h-4 text-blue-600" />
          <span>Structured Clinical Parameters (Table View)</span>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800">
          <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800 text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800">
              <tr>
                <th className="px-4 py-3 text-left font-bold text-slate-600 dark:text-slate-300">Parameter</th>
                <th className="px-4 py-3 text-left font-bold text-slate-600 dark:text-slate-300">Extracted Value</th>
                <th className="px-4 py-3 text-left font-bold text-slate-600 dark:text-slate-300">Source</th>
                <th className="px-4 py-3 text-left font-bold text-slate-600 dark:text-slate-300">Status</th>
                {isDoctorView && <th className="px-4 py-3 text-right font-bold text-slate-600 dark:text-slate-300">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 bg-white dark:bg-slate-900">
              {tableRows.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors">
                  <td className="px-4 py-3 font-bold text-slate-800 dark:text-slate-200 whitespace-nowrap">{row.parameter}</td>
                  <td className="px-4 py-3 font-medium text-slate-700 dark:text-slate-300">
                    {editingRowId === row.id ? (
                      <input
                        type="text"
                        value={editValue}
                        onChange={(e) => setEditValue(e.target.value)}
                        className="px-2 py-1 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-md text-xs w-full"
                      />
                    ) : (
                      row.value
                    )}
                  </td>
                  <td className="px-4 py-3 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-[10px] font-semibold">
                      {row.source}
                    </span>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      row.verification === 'Verified' 
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' 
                        : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                    }`}>
                      {row.verification}
                    </span>
                  </td>
                  {isDoctorView && (
                    <td className="px-4 py-3 text-right space-x-1 whitespace-nowrap">
                      {editingRowId === row.id ? (
                        <>
                          <button
                            onClick={() => handleSaveRowEdit(row.id)}
                            className="p-1 bg-emerald-600 text-white rounded hover:bg-emerald-700"
                            title="Save"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => setEditingRowId(null)}
                            className="p-1 bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 rounded hover:bg-slate-300"
                            title="Cancel"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            onClick={() => handleStartRowEdit(row)}
                            className="px-2 py-0.5 text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 rounded hover:bg-slate-200"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => handleToggleVerifyRow(row.id)}
                            className="px-2 py-0.5 text-[10px] font-bold bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300 rounded hover:bg-blue-100"
                          >
                            {row.verification === 'Verified' ? 'Flag' : 'Verify'}
                          </button>
                        </>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Section 3: AYUSH Parameters (if AYUSH mode) */}
      {summary.ayushParameters && Object.keys(summary.ayushParameters).length > 0 && (
        <div className="p-5 bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 rounded-2xl space-y-3">
          <div className="flex items-center space-x-2 pb-2 border-b border-emerald-200 dark:border-emerald-900 text-xs font-bold text-emerald-950 dark:text-emerald-300 uppercase tracking-wider">
            <Sparkles className="w-4 h-4 text-emerald-600" />
            <span>{t('summary_ayush_params')}</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            {Object.entries(summary.ayushParameters).map(([k, v]) => (
              <div key={k} className="p-2.5 bg-white/80 dark:bg-slate-900/80 rounded-xl border border-emerald-100 dark:border-emerald-900">
                <span className="font-bold text-emerald-900 dark:text-emerald-300 block">{k}</span>
                <span className="text-slate-700 dark:text-slate-300 font-medium">{String(v)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Section 4: Past History, Meds, Allergies Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        
        {/* Past Medical / Surgical */}
        <div className="p-4 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-200 dark:border-slate-700 text-xs space-y-2">
          <span className="font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
            {t('summary_pmh')} & {t('summary_psh')}
          </span>
          <ul className="list-disc pl-4 space-y-1 text-slate-800 dark:text-slate-200 font-medium">
            {summary.pastMedicalHistory.map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
            {summary.pastSurgicalHistory.map((item, idx) => (
              <li key={`surg_${idx}`}>{item}</li>
            ))}
          </ul>
        </div>

        {/* Current Meds & Allergies */}
        <div className="p-4 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-200 dark:border-slate-700 text-xs space-y-2">
          <span className="font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
            {t('summary_medications')} & {t('summary_allergies')}
          </span>
          <div className="space-y-1.5">
            <div className="text-slate-800 dark:text-slate-200 font-medium">
              <span className="font-bold text-blue-700 dark:text-blue-400">Meds: </span>
              {summary.currentMedications.join(', ') || 'None reported'}
            </div>
            <div className="text-slate-800 dark:text-slate-200 font-medium">
              <span className="font-bold text-amber-700 dark:text-amber-400">Allergies: </span>
              {summary.knownAllergies.join(', ') || 'No known allergies'}
            </div>
          </div>
        </div>

        {/* Personal & Family History */}
        <div className="p-4 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-200 dark:border-slate-700 text-xs space-y-1">
          <span className="font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
            {t('summary_personal_history')} & {t('summary_family_history')}
          </span>
          <p className="text-slate-700 dark:text-slate-300 font-medium">{summary.personalHistory}</p>
          <p className="text-slate-700 dark:text-slate-300 font-medium">{summary.familyHistory}</p>
        </div>

        {/* Review of Systems */}
        <div className="p-4 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-200 dark:border-slate-700 text-xs space-y-1">
          <span className="font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
            {t('summary_ros')}
          </span>
          <p className="text-slate-700 dark:text-slate-300 font-medium">{summary.reviewOfSystems}</p>
        </div>

      </div>

      {/* Doctor Assessment Notes (if confirmed) */}
      {(summary.doctorNotes || isDoctorView) && (
        <div className="p-4 bg-blue-50/70 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 rounded-2xl text-xs space-y-2">
          <span className="font-bold uppercase tracking-wider text-blue-900 dark:text-blue-200 block">
            Attending Physician Assessment & Clinical Plan
          </span>
          {isEditing ? (
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={t('add_doctor_notes')}
              className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-blue-300 dark:border-blue-700 rounded-xl text-xs text-slate-900 dark:text-white font-medium"
            />
          ) : (
            <p className="text-slate-800 dark:text-slate-200 font-semibold italic">
              {summary.doctorNotes || "Awaiting physician clinical review and final consultation notes."}
            </p>
          )}
          {summary.verifiedByDoctorName && (
            <div className="pt-2 border-t border-blue-200 dark:border-blue-800 text-[11px] text-blue-800 dark:text-blue-300 font-bold flex items-center justify-between">
              <span>Verified by: {summary.verifiedByDoctorName}</span>
              <span>{summary.verifiedAt ? new Date(summary.verifiedAt).toLocaleString() : ''}</span>
            </div>
          )}
        </div>
      )}

    </div>
  );
};
