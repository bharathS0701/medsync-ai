import React from 'react';
import { FileText, Trash2, Eye, ShieldCheck, CheckCircle2, FileImage } from 'lucide-react';
import { MedicalDocument } from '../../types';
import { useLanguage } from '../../context/LanguageContext';
import { useMode } from '../../context/ModeContext';

interface DocumentListProps {
  documents: MedicalDocument[];
  onSelectDocument: (doc: MedicalDocument) => void;
  onDeleteDocument?: (docId: string) => void;
}

export const DocumentList: React.FC<DocumentListProps> = ({
  documents,
  onSelectDocument,
  onDeleteDocument
}) => {
  const { t } = useLanguage();
  const { isAyush } = useMode();

  if (!documents || documents.length === 0) {
    return (
      <div className="p-8 text-center bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-3xl text-slate-400 dark:text-slate-500 text-xs sm:text-sm">
        No documents uploaded yet. Upload a prescription or lab report to extract data.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {documents.map((doc) => {
        const isScan = doc.isImageOnly || doc.fileType === 'x_ray';

        return (
          <div
            key={doc.documentId}
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 sm:p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm hover:border-slate-300 dark:hover:border-slate-700 transition-all"
          >
            <div className="flex items-start sm:items-center space-x-3 min-w-0">
              <div className={`p-2.5 rounded-xl shrink-0 ${isAyush ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400' : 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400'}`}>
                {isScan ? <FileImage className="w-5 h-5" /> : <FileText className="w-5 h-5" />}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white truncate max-w-full">
                    {doc.fileName}
                  </h4>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 shrink-0">
                    {t('ocr_status_completed')}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-1 text-xs text-slate-500 dark:text-slate-400 font-medium">
                  <span className="capitalize">{doc.fileType.replace('_', ' ')}</span>
                  <span>•</span>
                  <span>{new Date(doc.uploadedAt).toLocaleDateString()}</span>
                  {doc.extractedLabValues.length > 0 && (
                    <>
                      <span>•</span>
                      <span className="text-emerald-700 dark:text-emerald-400 font-semibold">{doc.extractedLabValues.length} Lab Tests</span>
                    </>
                  )}
                  {doc.extractedMedications.length > 0 && (
                    <>
                      <span>•</span>
                      <span className="text-blue-700 dark:text-blue-400 font-semibold">{doc.extractedMedications.length} Medications</span>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end space-x-2 shrink-0 sm:ml-3">
              <button
                type="button"
                onClick={() => onSelectDocument(doc)}
                className={`inline-flex items-center space-x-1 px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                  isAyush
                    ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/60'
                    : 'bg-blue-50 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/60'
                }`}
                title={t('side_by_side_view')}
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Inspect</span>
              </button>

              {onDeleteDocument && (
                <button
                  type="button"
                  onClick={() => onDeleteDocument(doc.documentId)}
                  className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/50 rounded-lg transition-colors"
                  title="Delete"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};
