import React, { useState, useRef } from 'react';
import { UploadCloud, FileText, CheckCircle2, Loader2, Sparkles, AlertCircle, FileSpreadsheet, Eye } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useMode } from '../../context/ModeContext';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import { MedicalDocument } from '../../types';

interface DocumentUploaderProps {
  onDocumentUploaded: (doc: MedicalDocument) => void;
}

export const DocumentUploader: React.FC<DocumentUploaderProps> = ({ onDocumentUploaded }) => {
  const { t } = useLanguage();
  const { isAyush, themeClasses } = useMode();
  const { patient } = useAuth();

  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [selectedType, setSelectedType] = useState('lab_report');
  const [lastUploaded, setLastUploaded] = useState<MedicalDocument | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFile = async (file: File) => {
    if (!file) return;
    setUploading(true);
    try {
      const res = await api.uploadDocument(file, patient?.patientId || 'P1045', selectedType);
      setLastUploaded(res);
      onDocumentUploaded(res);
    } catch (e) {
      console.error('Upload error:', e);
    } finally {
      setUploading(false);
    }
  };

  const handleDemoUpload = async (demoName: string, type: string) => {
    setUploading(true);
    try {
      const fakeFile = new File(
        [`Sample Medical Data for ${demoName}`],
        demoName,
        { type: 'application/pdf' }
      );
      const res = await api.uploadDocument(fakeFile, patient?.patientId || 'P1045', type);
      setLastUploaded(res);
      onDocumentUploaded(res);
    } catch (e) {
      console.error('Demo upload error:', e);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="w-full bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 border border-slate-200 dark:border-slate-800 shadow-xl transition-colors">
      
      {/* Header */}
      <div className="text-center mb-6">
        <h3 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">
          {t('documents_title')}
        </h3>
        <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
          {t('documents_subtitle')}
        </p>
      </div>

      {/* Document Type Selector */}
      <div className="flex flex-wrap items-center justify-center gap-2 mb-6">
        {[
          { id: 'lab_report', label: '🧪 Lab / Blood Report' },
          { id: 'prescription', label: '💊 Prescription' },
          { id: 'discharge_summary', label: '📋 Discharge Summary' },
          { id: 'x_ray', label: '🩻 X-ray / Scan' }
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setSelectedType(item.id)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
              selectedType === item.id
                ? `${isAyush ? 'bg-emerald-600 text-white shadow-md' : 'bg-blue-600 text-white shadow-md'}`
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Quick Demo Upload Shortcuts */}
      <div className="mb-6 p-3.5 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-2xl flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex items-center space-x-2">
          <Sparkles className="w-4 h-4 text-amber-500 shrink-0" />
          <span className="text-xs font-bold text-slate-700 dark:text-slate-200">Quick Test Samples:</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={uploading}
            onClick={() => handleDemoUpload('DrLalPathLabs_Blood_Report_2026.pdf', 'lab_report')}
            className="flex-1 sm:flex-initial text-xs font-semibold px-3 py-2 sm:py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 shadow-sm transition-colors text-center"
          >
            📄 Demo Lab Report (CBC/Amylase)
          </button>
          <button
            type="button"
            disabled={uploading}
            onClick={() => handleDemoUpload('MaxHospital_Prescription_2025.pdf', 'prescription')}
            className="flex-1 sm:flex-initial text-xs font-semibold px-3 py-2 sm:py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 shadow-sm transition-colors text-center"
          >
            💊 Demo Prescription (Pantoprazole)
          </button>
        </div>
      </div>

      {/* Drag & Drop Zone */}
      <div
        onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          if (e.dataTransfer.files && e.dataTransfer.files[0]) {
            handleFile(e.dataTransfer.files[0]);
          }
        }}
        onClick={() => fileInputRef.current?.click()}
        className={`border-2 border-dashed rounded-3xl p-8 sm:p-12 text-center cursor-pointer transition-all ${
          isDragging
            ? `${isAyush ? 'border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/30' : 'border-blue-500 bg-blue-50/50 dark:bg-blue-950/30'}`
            : 'border-slate-300 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-600 bg-slate-50/50 dark:bg-slate-800/40'
        }`}
      >
        <input
          type="file"
          ref={fileInputRef}
          onChange={(e) => e.target.files && handleFile(e.target.files[0])}
          className="hidden"
          accept=".pdf,.png,.jpg,.jpeg"
        />

        <div className="flex flex-col items-center justify-center space-y-3">
          <div className={`p-4 rounded-2xl ${isAyush ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-400' : 'bg-blue-100 dark:bg-blue-950/70 text-blue-700 dark:text-blue-400'}`}>
            {uploading ? (
              <Loader2 className="w-8 h-8 animate-spin" />
            ) : (
              <UploadCloud className="w-8 h-8" />
            )}
          </div>
          <div>
            <p className="text-sm sm:text-base font-bold text-slate-800 dark:text-slate-100">
              {uploading ? t('ocr_status_processing') : t('drop_files_here')}
            </p>
            <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">
              {t('supported_files')}
            </p>
          </div>
        </div>
      </div>

      {/* OCR Extraction Result Toast / Banner */}
      {lastUploaded && (
        <div className="mt-6 p-4 sm:p-5 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-2xl flex items-start space-x-3.5 animate-in fade-in slide-in-from-bottom-2">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
          <div className="flex-1 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-bold text-emerald-950 dark:text-emerald-200 text-sm">{lastUploaded.fileName}</span>
              <span className="font-bold px-2 py-0.5 rounded-full bg-emerald-200 dark:bg-emerald-900 text-emerald-800 dark:text-emerald-200">
                {t('ocr_status_completed')}
              </span>
            </div>
            <p className="text-emerald-800 dark:text-emerald-300 mt-1 font-medium">
              Extracted {lastUploaded.extractedLabValues.length} lab parameter(s) & {lastUploaded.extractedMedications.length} medication(s).
            </p>
          </div>
        </div>
      )}

    </div>
  );
};
