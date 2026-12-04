import React, { useState } from 'react';
import { 
  FileText, CheckCircle2, AlertTriangle, ShieldCheck, X, Pill, 
  Activity, Info, Download, Eye, Sparkles, ExternalLink 
} from 'lucide-react';
import { MedicalDocument } from '../../types';
import { useLanguage } from '../../context/LanguageContext';
import { useMode } from '../../context/ModeContext';

interface MedicalRecordViewerProps {
  document: MedicalDocument;
  onClose: () => void;
}

export const MedicalRecordViewer: React.FC<MedicalRecordViewerProps> = ({ document, onClose }) => {
  const { t } = useLanguage();
  const { isAyush } = useMode();
  const [leftTab, setLeftTab] = useState<'preview' | 'ocr'>('preview');

  const fileUrl = `/api/documents/file/${document.documentId}`;
  const isImage = document.isImageOnly || document.fileName.match(/\.(jpeg|jpg|gif|png|webp|bmp)$/i);
  const isPdf = document.fileName.toLowerCase().endsWith('.pdf');

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 w-full max-w-5xl rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col max-h-[92vh] animate-in fade-in zoom-in-95 duration-200">
        
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/80">
          <div className="flex items-start sm:items-center space-x-3 min-w-0 flex-1">
            <div className={`p-2 sm:p-2.5 rounded-2xl text-white shadow-md shrink-0 ${isAyush ? 'bg-emerald-600' : 'bg-blue-600'}`}>
              <FileText className="w-5 h-5 sm:w-6 sm:h-6" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <h3 className="text-sm sm:text-lg font-black text-slate-900 dark:text-white truncate max-w-full">
                  {document.fileName}
                </h3>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300">
                  {t('ocr_status_completed')}
                </span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-100 dark:bg-purple-950 text-purple-800 dark:text-purple-300 flex items-center gap-1">
                  <Sparkles className="w-3 h-3 shrink-0" />
                  <span>Ollama Llama3.2 Enhanced</span>
                </span>
              </div>
              <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 font-medium mt-0.5 truncate">
                Uploaded: {new Date(document.uploadedAt).toLocaleString()} • Patient ID: {document.patientId}
              </p>
            </div>
          </div>

          <div className="flex items-center justify-end space-x-2 shrink-0">
            <a
              href={fileUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors"
              title="Open raw document in new tab"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Raw File</span>
            </a>

            <button
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800 rounded-xl transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content Body: Side by Side View */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-2 gap-6">
          
          {/* Left Column: Interactive Document Viewer / Raw OCR Stream */}
          <div className="flex flex-col h-full bg-slate-100 dark:bg-slate-950 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-inner min-h-[350px]">
            {/* View Switcher Tabs */}
            <div className="flex items-center justify-between px-3 py-2 bg-slate-200/70 dark:bg-slate-900 border-b border-slate-300/60 dark:border-slate-800 text-xs">
              <div className="flex items-center space-x-1">
                <button
                  onClick={() => setLeftTab('preview')}
                  className={`px-3 py-1 rounded-lg font-bold transition-all flex items-center space-x-1 ${
                    leftTab === 'preview'
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Document View</span>
                </button>
                <button
                  onClick={() => setLeftTab('ocr')}
                  className={`px-3 py-1 rounded-lg font-bold transition-all flex items-center space-x-1 ${
                    leftTab === 'ocr'
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Raw OCR Stream</span>
                </button>
              </div>

              <a
                href={fileUrl}
                target="_blank"
                rel="noreferrer"
                className="text-[11px] font-bold text-blue-600 dark:text-blue-400 flex items-center gap-1 hover:underline"
              >
                <span>Full View</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>

            {/* Viewer Pane */}
            <div className="flex-1 p-3 overflow-auto flex items-center justify-center">
              {leftTab === 'preview' ? (
                isImage ? (
                  <img
                    src={fileUrl}
                    alt={document.fileName}
                    className="max-h-[450px] max-w-full object-contain rounded-xl shadow-md border border-slate-200 dark:border-slate-800"
                    onError={(e) => {
                      (e.target as HTMLElement).style.display = 'none';
                    }}
                  />
                ) : isPdf ? (
                  <iframe
                    src={fileUrl}
                    title={document.fileName}
                    className="w-full h-full min-h-[420px] rounded-xl border border-slate-200 dark:border-slate-800 bg-white"
                  />
                ) : (
                  <div className="text-center p-6 space-y-2">
                    <FileText className="w-12 h-12 text-slate-400 mx-auto" />
                    <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      Medical Document: {document.fileName}
                    </p>
                    <a
                      href={fileUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-block px-3 py-1.5 bg-blue-600 text-white font-bold text-xs rounded-xl shadow-sm"
                    >
                      Open Document
                    </a>
                  </div>
                )
              ) : (
                <div className="w-full h-full p-3 font-mono text-xs text-slate-800 dark:text-slate-200 whitespace-pre-wrap overflow-y-auto">
                  {document.ocrRawText || "No raw OCR text available."}
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Tabulated Structured Clinical Entities */}
          <div className="space-y-4 overflow-y-auto">
            
            <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
              <span className="font-extrabold uppercase tracking-wider text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-purple-600" />
                <span>Cleaned & Tabulated Data</span>
              </span>
              <span className="text-[11px] text-emerald-700 dark:text-emerald-400 font-bold flex items-center space-x-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Verified Schema</span>
              </span>
            </div>

            {/* Tabulated Medications */}
            {document.extractedMedications && document.extractedMedications.length > 0 && (
              <div className="bg-purple-50/60 dark:bg-purple-950/30 rounded-2xl p-4 border border-purple-200 dark:border-purple-900 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2 text-xs font-black text-purple-950 dark:text-purple-200">
                    <Pill className="w-4 h-4 text-purple-600" />
                    <span>Prescription Medications (Cleaned & Tabulated)</span>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 bg-purple-200 dark:bg-purple-900 text-purple-900 dark:text-purple-200 rounded-full">
                    {document.extractedMedications.length} items
                  </span>
                </div>

                <div className="overflow-x-auto rounded-xl border border-purple-200 dark:border-purple-900 bg-white dark:bg-slate-900">
                  <table className="min-w-full divide-y divide-purple-200 dark:divide-purple-900 text-xs">
                    <thead className="bg-purple-100/70 dark:bg-purple-950">
                      <tr>
                        <th className="px-3 py-2 text-left font-bold text-purple-900 dark:text-purple-200">Medication</th>
                        <th className="px-3 py-2 text-left font-bold text-purple-900 dark:text-purple-200">Dosage</th>
                        <th className="px-3 py-2 text-left font-bold text-purple-900 dark:text-purple-200">Frequency</th>
                        <th className="px-3 py-2 text-left font-bold text-purple-900 dark:text-purple-200">Duration</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-purple-100 dark:divide-slate-800">
                      {document.extractedMedications.map((med, idx) => (
                        <tr key={idx} className="hover:bg-purple-50/40 dark:hover:bg-purple-950/30">
                          <td className="px-3 py-2 font-black text-purple-950 dark:text-purple-100">{med.drugName}</td>
                          <td className="px-3 py-2 font-bold text-slate-700 dark:text-slate-300">{med.dosage || '-'}</td>
                          <td className="px-3 py-2 text-slate-600 dark:text-slate-300">{med.frequency || '-'}</td>
                          <td className="px-3 py-2 font-semibold text-purple-700 dark:text-purple-300">{med.duration || '-'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Tabulated Laboratory Values */}
            {document.extractedLabValues && document.extractedLabValues.length > 0 && (
              <div className="bg-blue-50/60 dark:bg-blue-950/30 rounded-2xl p-4 border border-blue-200 dark:border-blue-900 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2 text-xs font-black text-blue-950 dark:text-blue-200">
                    <Activity className="w-4 h-4 text-blue-600" />
                    <span>Laboratory Investigation Panels</span>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 bg-blue-200 dark:bg-blue-900 text-blue-900 dark:text-blue-200 rounded-full">
                    {document.extractedLabValues.length} tests
                  </span>
                </div>

                <div className="overflow-x-auto rounded-xl border border-blue-200 dark:border-blue-900 bg-white dark:bg-slate-900">
                  <table className="min-w-full divide-y divide-blue-200 dark:divide-blue-900 text-xs">
                    <thead className="bg-blue-100/70 dark:bg-blue-950">
                      <tr>
                        <th className="px-3 py-2 text-left font-bold text-blue-900 dark:text-blue-200">Test Name</th>
                        <th className="px-3 py-2 text-left font-bold text-blue-900 dark:text-blue-200">Result</th>
                        <th className="px-3 py-2 text-left font-bold text-blue-900 dark:text-blue-200">Ref Range</th>
                        <th className="px-3 py-2 text-left font-bold text-blue-900 dark:text-blue-200">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-blue-100 dark:divide-slate-800">
                      {document.extractedLabValues.map((lab, idx) => (
                        <tr key={idx} className="hover:bg-blue-50/40 dark:hover:bg-blue-950/30">
                          <td className="px-3 py-2 font-bold text-slate-900 dark:text-white">{lab.testName}</td>
                          <td className="px-3 py-2 font-black text-blue-600 dark:text-blue-400">{lab.resultValue} {lab.unit}</td>
                          <td className="px-3 py-2 text-slate-500 dark:text-slate-400">{lab.referenceRange || 'Standard'}</td>
                          <td className="px-3 py-2">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              lab.status === 'NORMAL' 
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' 
                                : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                            }`}>
                              {lab.status || 'NORMAL'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Diagnoses Mentioned */}
            {document.diagnosesMentioned && document.diagnosesMentioned.length > 0 && (
              <div className="p-3 bg-slate-50 dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1.5">
                  Clinical Diagnoses & Impressions
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {document.diagnosesMentioned.map((d, idx) => (
                    <span key={idx} className="px-2.5 py-1 rounded-xl text-xs font-bold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 shadow-2xs">
                      {d}
                    </span>
                  ))}
                </div>
              </div>
            )}

          </div>

        </div>

      </div>
    </div>
  );
};
