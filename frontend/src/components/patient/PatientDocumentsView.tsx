import React, { useState, useEffect } from 'react';
import { 
  FileText, UploadCloud, Eye, Trash2, CheckCircle2, AlertCircle, 
  Sparkles, Download, Calendar, Pill, Activity, ShieldCheck, RefreshCw, 
  Lock, ArrowRight, UserCheck, Shield, ExternalLink
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useMode } from '../../context/ModeContext';
import { useLanguage } from '../../context/LanguageContext';
import { api } from '../../services/api';
import { MedicalDocument } from '../../types';
import { DocumentUploader } from '../documents/DocumentUploader';

export const PatientDocumentsView: React.FC = () => {
  const { patient, setPatientStep } = useAuth();
  const { isAyush } = useMode();
  const { t } = useLanguage();

  const [documents, setDocuments] = useState<MedicalDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDoc, setSelectedDoc] = useState<MedicalDocument | null>(null);
  const [showUploader, setShowUploader] = useState(false);
  const [previewTab, setPreviewTab] = useState<'preview' | 'ocr'>('preview');

  const activePatientId = patient?.patientId || 'P1045';
  const activePatientName = patient?.name || 'Ramesh Kumar';
  const activeAbhaNumber = patient?.abhaNumber || 'DEMO-ABHA-1045';

  const fetchDocuments = async () => {
    setLoading(true);
    try {
      const docs = await api.getDocuments(activePatientId);
      setDocuments(docs);
      if (docs.length > 0 && !selectedDoc) {
        setSelectedDoc(docs[0]);
      }
    } catch (e) {
      console.error("Error loading patient documents:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDocuments();
  }, [activePatientId]);

  const handleDelete = async (docId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!window.confirm("Are you sure you want to delete this document from your medical record?")) return;
    try {
      await api.deleteDocument(docId);
      setDocuments(prev => prev.filter(d => d.documentId !== docId));
      if (selectedDoc?.documentId === docId) {
        setSelectedDoc(null);
      }
    } catch (err) {
      console.error("Delete error:", err);
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      
      {/* Top Banner with Patient Identity Callout */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-7 border border-slate-200 dark:border-slate-800 shadow-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1.5">
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-300 flex items-center gap-1">
              <UserCheck className="w-3.5 h-3.5" />
              <span>Logged In: {activePatientName}</span>
            </span>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 flex items-center gap-1">
              <Lock className="w-3.5 h-3.5" />
              <span>Patient ID: {activePatientId}</span>
            </span>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
              ABHA: {activeAbhaNumber}
            </span>
          </div>

          <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
            Private Medical Records & Uploads
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>Strict privacy: Only medical records associated with your logged-in ID (<strong>{activePatientId}</strong>) are visible.</span>
          </p>
        </div>

        <div className="flex items-center space-x-2.5 w-full sm:w-auto">
          <button
            onClick={() => setShowUploader(!showUploader)}
            className={`flex-1 sm:flex-initial px-4 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center space-x-1.5 shadow-md transition-all ${
              showUploader 
                ? 'bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-white' 
                : `${isAyush ? 'bg-emerald-600 text-white hover:bg-emerald-700' : 'bg-blue-600 text-white hover:bg-blue-700'}`
            }`}
          >
            <UploadCloud className="w-4 h-4" />
            <span>{showUploader ? 'Close Uploader' : 'Upload Medical Record'}</span>
          </button>

          <button
            onClick={fetchDocuments}
            className="p-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl text-slate-600 dark:text-slate-300"
            title="Refresh Files"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Upload Drawer */}
      {showUploader && (
        <div className="animate-in fade-in slide-in-from-top-4 duration-300">
          <DocumentUploader onDocumentUploaded={(doc) => {
            setDocuments(prev => [doc, ...prev]);
            setSelectedDoc(doc);
            setShowUploader(false);
          }} />
        </div>
      )}

      {/* Main Content: Files List & Side-by-Side Detail View */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left Column: List of Uploaded Documents (4 cols) */}
        <div className="lg:col-span-4 space-y-3">
          <div className="flex items-center justify-between px-1">
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-400">
              Your Records ({documents.length})
            </h3>
            <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
              Encrypted & Isolated
            </span>
          </div>

          {loading ? (
            <div className="p-8 text-center bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800">
              <RefreshCw className="w-6 h-6 animate-spin text-blue-600 mx-auto mb-2" />
              <p className="text-xs text-slate-500">Loading your private files...</p>
            </div>
          ) : documents.length === 0 ? (
            <div className="p-8 text-center bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 space-y-3">
              <UploadCloud className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" />
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                No medical documents uploaded yet for ID: {activePatientId}.
              </p>
              <button
                onClick={() => setShowUploader(true)}
                className={`px-4 py-2 rounded-xl text-xs font-bold text-white shadow-sm ${
                  isAyush ? 'bg-emerald-600' : 'bg-blue-600'
                }`}
              >
                Upload your first medical report
              </button>
            </div>
          ) : (
            documents.map((doc) => {
              const isSelected = selectedDoc?.documentId === doc.documentId;
              const isLab = doc.fileType === 'lab_report';
              const isRx = doc.fileType === 'prescription';

              return (
                <div
                  key={doc.documentId}
                  onClick={() => setSelectedDoc(doc)}
                  className={`p-3.5 rounded-2xl border cursor-pointer transition-all ${
                    isSelected
                      ? 'bg-blue-50/70 dark:bg-blue-950/40 border-blue-300 dark:border-blue-700 shadow-md ring-2 ring-blue-500/20'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start space-x-2.5">
                      <div className={`p-2 rounded-xl text-white shrink-0 ${
                        isRx ? 'bg-purple-600' : isLab ? 'bg-amber-600' : 'bg-blue-600'
                      }`}>
                        {isRx ? <Pill className="w-3.5 h-3.5" /> : isLab ? <Activity className="w-3.5 h-3.5" /> : <FileText className="w-3.5 h-3.5" />}
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-slate-900 dark:text-white line-clamp-1">
                          {doc.fileName}
                        </h4>
                        <span className="text-[10px] text-slate-500 dark:text-slate-400 flex items-center gap-1 mt-0.5">
                          <Calendar className="w-3 h-3" />
                          {doc.uploadedAt ? new Date(doc.uploadedAt).toLocaleDateString() : 'Today'}
                        </span>
                      </div>
                    </div>

                    <button
                      onClick={(e) => handleDelete(doc.documentId, e)}
                      className="p-1 text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/50 rounded-lg transition-colors"
                      title="Delete document"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="mt-2.5 pt-2 border-t border-slate-200/60 dark:border-slate-800 flex items-center justify-between text-[10px]">
                    <span className="font-semibold text-slate-500 dark:text-slate-400 uppercase">
                      {doc.fileType.replace('_', ' ')}
                    </span>
                    <span className="px-2 py-0.5 rounded-full font-bold bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300">
                      OCR Extracted
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Right Column: Detailed Document & Interactive Preview (8 cols) */}
        <div className="lg:col-span-8">
          {selectedDoc ? (
            <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 sm:p-6 border border-slate-200 dark:border-slate-800 shadow-xl space-y-5">
              
              {/* Document Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800 gap-2">
                <div>
                  <div className="flex items-center space-x-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-300">
                      {selectedDoc.fileType.replace('_', ' ')}
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-100 dark:bg-purple-950 text-purple-800 dark:text-purple-300 flex items-center gap-1">
                      <Sparkles className="w-3 h-3" />
                      <span>Ollama Llama3.2 Tabulated</span>
                    </span>
                  </div>
                  <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white mt-1">
                    {selectedDoc.fileName}
                  </h3>
                </div>

                <div className="flex items-center space-x-2">
                  <a
                    href={`/api/documents/file/${selectedDoc.documentId}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download File</span>
                  </a>
                </div>
              </div>

              {/* Inline Document Preview Box */}
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-slate-50 dark:bg-slate-950">
                <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-slate-100 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 text-xs">
                  <div className="flex items-center space-x-1">
                    <button
                      onClick={() => setPreviewTab('preview')}
                      className={`px-3 py-1 rounded-lg font-bold transition-all flex items-center space-x-1 ${
                        previewTab === 'preview'
                          ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Document View</span>
                    </button>
                    <button
                      onClick={() => setPreviewTab('ocr')}
                      className={`px-3 py-1 rounded-lg font-bold transition-all flex items-center space-x-1 ${
                        previewTab === 'ocr'
                          ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>Verbatim OCR Text</span>
                    </button>
                  </div>

                  <a
                    href={`/api/documents/file/${selectedDoc.documentId}`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[11px] font-bold text-blue-600 dark:text-blue-400 flex items-center gap-1 hover:underline"
                  >
                    <span>Full Screen</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>

                <div className="p-3 min-h-[220px] max-h-[360px] overflow-auto flex items-center justify-center">
                  {previewTab === 'preview' ? (
                    selectedDoc.fileName.match(/\.(jpeg|jpg|gif|png|webp|bmp)$/i) || selectedDoc.isImageOnly ? (
                      <img
                        src={`/api/documents/file/${selectedDoc.documentId}`}
                        alt={selectedDoc.fileName}
                        className="max-h-[320px] max-w-full object-contain rounded-xl shadow-sm border border-slate-200 dark:border-slate-800"
                        onError={(e) => {
                          (e.target as HTMLElement).style.display = 'none';
                        }}
                      />
                    ) : selectedDoc.fileName.toLowerCase().endsWith('.pdf') ? (
                      <iframe
                        src={`/api/documents/file/${selectedDoc.documentId}`}
                        title={selectedDoc.fileName}
                        className="w-full h-[320px] rounded-xl border border-slate-200 dark:border-slate-800 bg-white"
                      />
                    ) : (
                      <div className="text-center p-6 space-y-2">
                        <FileText className="w-10 h-10 text-slate-400 mx-auto" />
                        <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
                          {selectedDoc.fileName}
                        </p>
                      </div>
                    )
                  ) : (
                    <div className="w-full h-full p-2 font-mono text-[11px] text-slate-800 dark:text-slate-200 whitespace-pre-wrap">
                      {selectedDoc.ocrRawText || "Document text preserved for physician review."}
                    </div>
                  )}
                </div>
              </div>

              {/* Tabulated Medications */}
              {selectedDoc.extractedMedications && selectedDoc.extractedMedications.length > 0 && (
                <div className="space-y-2">
                  <span className="text-xs font-extrabold text-purple-950 dark:text-purple-200 uppercase tracking-wider flex items-center gap-1.5">
                    <Pill className="w-4 h-4 text-purple-600" />
                    <span>Prescription Medications (Cleaned & Tabulated by Ollama Llama 3.2)</span>
                  </span>
                  <div className="overflow-x-auto rounded-2xl border border-purple-200 dark:border-purple-900 bg-white dark:bg-slate-900">
                    <table className="min-w-full divide-y divide-purple-200 dark:divide-purple-900 text-xs">
                      <thead className="bg-purple-50 dark:bg-purple-950">
                        <tr>
                          <th className="px-3.5 py-2.5 text-left font-bold text-purple-900 dark:text-purple-200">Medication</th>
                          <th className="px-3.5 py-2.5 text-left font-bold text-purple-900 dark:text-purple-200">Dosage</th>
                          <th className="px-3.5 py-2.5 text-left font-bold text-purple-900 dark:text-purple-200">Frequency</th>
                          <th className="px-3.5 py-2.5 text-left font-bold text-purple-900 dark:text-purple-200">Duration</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-purple-100 dark:divide-slate-800">
                        {selectedDoc.extractedMedications.map((med, idx) => (
                          <tr key={idx} className="hover:bg-purple-50/40 dark:hover:bg-purple-950/30">
                            <td className="px-3.5 py-2 font-extrabold text-purple-950 dark:text-purple-100">{med.drugName}</td>
                            <td className="px-3.5 py-2 font-bold text-slate-700 dark:text-slate-300">{med.dosage || '-'}</td>
                            <td className="px-3.5 py-2 text-slate-600 dark:text-slate-300">{med.frequency || '-'}</td>
                            <td className="px-3.5 py-2 font-semibold text-purple-700 dark:text-purple-300">{med.duration || '-'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Extracted Lab Tests Table */}
              {selectedDoc.extractedLabValues && selectedDoc.extractedLabValues.length > 0 && (
                <div className="space-y-2">
                  <span className="text-xs font-extrabold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-1.5">
                    <Activity className="w-4 h-4 text-blue-600" />
                    <span>Extracted Laboratory Values</span>
                  </span>
                  <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800">
                    <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                      <thead className="bg-slate-50 dark:bg-slate-800">
                        <tr>
                          <th className="px-3.5 py-2.5 text-left font-bold text-slate-600 dark:text-slate-300">Test Name</th>
                          <th className="px-3.5 py-2.5 text-left font-bold text-slate-600 dark:text-slate-300">Result</th>
                          <th className="px-3.5 py-2.5 text-left font-bold text-slate-600 dark:text-slate-300">Ref Range</th>
                          <th className="px-3.5 py-2.5 text-left font-bold text-slate-600 dark:text-slate-300">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                        {selectedDoc.extractedLabValues.map((lab, idx) => (
                          <tr key={idx} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                            <td className="px-3.5 py-2 font-bold text-slate-800 dark:text-slate-200">{lab.testName}</td>
                            <td className="px-3.5 py-2 font-extrabold text-blue-600 dark:text-blue-400">{lab.resultValue} {lab.unit}</td>
                            <td className="px-3.5 py-2 text-slate-500 dark:text-slate-400">{lab.referenceRange || 'Standard'}</td>
                            <td className="px-3.5 py-2">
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

            </div>
          ) : (
            <div className="p-12 text-center bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 space-y-2">
              <FileText className="w-12 h-12 text-slate-300 dark:text-slate-600 mx-auto" />
              <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
                Select a document to inspect OCR entities
              </p>
              <p className="text-xs text-slate-400">
                Click any file on the left to preview extracted labs, medications, and original image/PDF.
              </p>
            </div>
          )}
        </div>

      </div>

    </div>
  );
};
