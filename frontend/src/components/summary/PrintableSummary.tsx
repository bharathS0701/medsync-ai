import React from 'react';
import { Printer, Download, ArrowLeft, ShieldAlert, CheckCircle2, Building, QrCode } from 'lucide-react';
import { IntakeSummary } from '../../types';
import { useLanguage } from '../../context/LanguageContext';
import { useMode } from '../../context/ModeContext';
import { jsPDF } from 'jspdf';

interface PrintableSummaryProps {
  summary: IntakeSummary;
  onBack?: () => void;
}

export const PrintableSummary: React.FC<PrintableSummaryProps> = ({ summary, onBack }) => {
  const { t } = useLanguage();
  const { isAyush } = useMode();

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPdf = () => {
    const doc = new jsPDF();
    
    // Header
    doc.setFontSize(18);
    doc.setTextColor(33, 37, 41);
    doc.text("MEDSYNC - CLINICAL INTAKE SUMMARY", 14, 20);
    
    doc.setFontSize(10);
    doc.setTextColor(100, 100, 100);
    doc.text("AI-Assisted Pre-Consultation Hospital Intake Form", 14, 26);
    doc.text(`Generated: ${new Date(summary.generatedAt).toLocaleString()} | Mode: ${summary.mode.toUpperCase()}`, 14, 31);
    
    doc.setDrawColor(200, 200, 200);
    doc.line(14, 34, 196, 34);

    // Patient Demographics
    doc.setFontSize(11);
    doc.setTextColor(0, 0, 0);
    doc.text(`Patient Name: ${summary.patientName}`, 14, 42);
    doc.text(`ABHA Number: ${summary.abhaNumber}`, 110, 42);
    doc.text(`Encounter ID: ${summary.encounterId} (Token 247)`, 14, 48);
    doc.text(`Verification: ${summary.verifiedByDoctor ? 'Physician Verified' : 'Pending Verification'}`, 110, 48);

    doc.line(14, 52, 196, 52);

    // Clinical Sections
    doc.setFontSize(12);
    doc.setTextColor(30, 64, 175);
    doc.text("1. CHIEF COMPLAINT", 14, 60);
    doc.setFontSize(10);
    doc.setTextColor(0, 0, 0);
    doc.text(`${summary.chiefComplaint} (Duration: ${summary.duration})`, 14, 66);

    doc.setFontSize(12);
    doc.setTextColor(30, 64, 175);
    doc.text("2. HISTORY OF PRESENT ILLNESS (HPI)", 14, 76);
    doc.setFontSize(10);
    doc.setTextColor(0, 0, 0);
    const splitHpi = doc.splitTextToSize(summary.historyOfPresentIllness, 180);
    doc.text(splitHpi, 14, 82);

    let yOffset = 82 + (splitHpi.length * 5) + 6;

    // Past History & Meds
    doc.setFontSize(12);
    doc.setTextColor(30, 64, 175);
    doc.text("3. PAST HISTORY, MEDICATIONS & ALLERGIES", 14, yOffset);
    yOffset += 6;
    doc.setFontSize(10);
    doc.setTextColor(0, 0, 0);
    doc.text(`Past Medical: ${summary.pastMedicalHistory.join(', ') || 'None reported'}`, 14, yOffset);
    yOffset += 5;
    doc.text(`Past Surgical: ${summary.pastSurgicalHistory.join(', ') || 'None'}`, 14, yOffset);
    yOffset += 5;
    doc.text(`Current Meds: ${summary.currentMedications.join(', ') || 'None'}`, 14, yOffset);
    yOffset += 5;
    doc.text(`Allergies: ${summary.knownAllergies.join(', ') || 'None reported (NKDA)'}`, 14, yOffset);
    yOffset += 8;

    // AYUSH Parameters if applicable
    if (summary.ayushParameters) {
      doc.setFontSize(12);
      doc.setTextColor(5, 150, 105);
      doc.text("4. AYUSH / AYURVEDIC CLINICAL PARAMETERS", 14, yOffset);
      yOffset += 6;
      doc.setFontSize(9);
      doc.setTextColor(0, 0, 0);
      Object.entries(summary.ayushParameters).forEach(([k, v]) => {
        doc.text(`${k}: ${v}`, 14, yOffset);
        yOffset += 5;
      });
      yOffset += 4;
    }

    // Safety Disclaimer
    yOffset = Math.min(yOffset, 250);
    doc.setDrawColor(220, 38, 38);
    doc.line(14, yOffset, 196, yOffset);
    yOffset += 5;
    doc.setFontSize(8);
    doc.setTextColor(185, 28, 28);
    doc.text("AI-ASSISTED INTAKE — PHYSICIAN VERIFICATION REQUIRED", 14, yOffset);
    yOffset += 4;
    doc.text("This document is a pre-consultation summary of patient-reported history. It does not constitute a clinical diagnosis or medical prescription.", 14, yOffset);

    // Doctor Signature Line
    yOffset += 14;
    doc.setDrawColor(100, 100, 100);
    doc.line(130, yOffset, 190, yOffset);
    doc.setFontSize(9);
    doc.setTextColor(50, 50, 50);
    doc.text("Physician Signature & Date", 135, yOffset + 5);

    doc.save(`MedSync_Intake_${summary.patientName.replace(' ', '_')}_Token247.pdf`);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      
      {/* Print Control Toolbar (Hidden during browser print) */}
      <div className="flex flex-wrap items-center justify-between gap-2 p-3.5 sm:p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm print:hidden transition-colors">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="flex items-center space-x-1.5 px-3 py-2 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Summary</span>
          </button>
        )}

        <div className="flex flex-wrap items-center gap-2 ml-auto">
          <button
            type="button"
            onClick={handleDownloadPdf}
            className="inline-flex items-center space-x-1.5 px-3.5 sm:px-4 py-2 bg-slate-800 hover:bg-slate-900 dark:bg-slate-700 dark:hover:bg-slate-600 text-white text-xs font-bold rounded-xl shadow-sm transition-all"
          >
            <Download className="w-4 h-4" />
            <span>Download PDF</span>
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className={`inline-flex items-center space-x-1.5 px-3.5 sm:px-4 py-2 text-white text-xs font-bold rounded-xl shadow-md transition-all ${
              isAyush ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-blue-600 hover:bg-blue-700'
            }`}
          >
            <Printer className="w-4 h-4" />
            <span>{t('print_save_pdf')}</span>
          </button>
        </div>
      </div>

      {/* Printable Sheet (A4 Styled Document) */}
      <div className="bg-white p-4 sm:p-8 md:p-12 rounded-3xl border border-slate-200 shadow-xl print:shadow-none print:border-none print:p-0 text-slate-900 font-sans space-y-6 overflow-x-auto">
        
        {/* Hospital Brand Header */}
        <div className="flex flex-col sm:flex-row items-start justify-between gap-3 border-b-2 border-slate-900 pb-4">
          <div>
            <div className="flex items-center space-x-2">
              <span className="text-2xl font-black tracking-tight text-slate-900">
                MED<span className={isAyush ? 'text-emerald-700' : 'text-blue-700'}>SYNC</span>
              </span>
              <span className="text-xs font-extrabold uppercase px-2 py-0.5 rounded bg-slate-900 text-white">
                Clinical Intake Sheet
              </span>
            </div>
            <p className="text-xs text-slate-500 font-semibold mt-1">
              Max Super Speciality Hospital / OPD Clinical Services
            </p>
          </div>

          <div className="text-right text-xs">
            <span className="font-bold text-slate-900 block">Token #247 (Encounter {summary.encounterId})</span>
            <span className="text-slate-500 font-medium">{new Date(summary.generatedAt).toLocaleString()}</span>
            <span className="block mt-0.5 font-bold uppercase text-[10px] text-emerald-700">
              ABDM Sandbox Linked
            </span>
          </div>
        </div>

        {/* Patient Demographics Box */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 bg-slate-50 rounded-xl border border-slate-200 text-xs">
          <div>
            <span className="text-slate-400 font-bold uppercase text-[10px]">Patient Name</span>
            <p className="font-bold text-slate-900 text-sm">{summary.patientName}</p>
          </div>
          <div>
            <span className="text-slate-400 font-bold uppercase text-[10px]">ABHA Identity</span>
            <p className="font-bold text-slate-900 text-sm">{summary.abhaNumber}</p>
          </div>
          <div>
            <span className="text-slate-400 font-bold uppercase text-[10px]">Department</span>
            <p className="font-bold text-slate-900 text-sm">General Medicine</p>
          </div>
          <div>
            <span className="text-slate-400 font-bold uppercase text-[10px]">Medical Mode</span>
            <p className="font-bold text-slate-900 text-sm capitalize">{summary.mode}</p>
          </div>
        </div>

        {/* Clinical Section 1: Chief Complaint */}
        <div className="space-y-1">
          <h4 className="text-xs font-black uppercase tracking-wider text-slate-500 border-b border-slate-200 pb-1">
            1. Chief Complaint
          </h4>
          <p className="text-sm font-extrabold text-slate-900 pt-1">
            {summary.chiefComplaint} <span className="text-xs font-semibold text-slate-500">(Duration: {summary.duration})</span>
          </p>
        </div>

        {/* Clinical Section 2: HPI */}
        <div className="space-y-1">
          <h4 className="text-xs font-black uppercase tracking-wider text-slate-500 border-b border-slate-200 pb-1">
            2. History of Present Illness (HPI)
          </h4>
          <p className="text-xs sm:text-sm font-medium text-slate-800 leading-relaxed pt-1">
            {summary.historyOfPresentIllness}
          </p>
        </div>

        {/* Clinical Section 3: Past History & Meds */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
          <div className="space-y-1 text-xs">
            <h4 className="font-black uppercase tracking-wider text-slate-500 border-b border-slate-200 pb-1">
              3. Past Medical & Surgical History
            </h4>
            <p className="text-slate-800 font-medium pt-1">
              <span className="font-bold">Medical: </span>
              {summary.pastMedicalHistory.join(', ') || 'None reported'}
            </p>
            <p className="text-slate-800 font-medium">
              <span className="font-bold">Surgical: </span>
              {summary.pastSurgicalHistory.join(', ') || 'No prior surgeries'}
            </p>
          </div>

          <div className="space-y-1 text-xs">
            <h4 className="font-black uppercase tracking-wider text-slate-500 border-b border-slate-200 pb-1">
              4. Current Medications & Allergies
            </h4>
            <p className="text-slate-800 font-medium pt-1">
              <span className="font-bold text-blue-700">Meds: </span>
              {summary.currentMedications.join(', ') || 'None'}
            </p>
            <p className="text-slate-800 font-medium">
              <span className="font-bold text-amber-700">Allergies: </span>
              {summary.knownAllergies.join(', ') || 'No known drug allergies (NKDA)'}
            </p>
          </div>
        </div>

        {/* Clinical Section 4: AYUSH Parameters (if AYUSH) */}
        {summary.ayushParameters && Object.keys(summary.ayushParameters).length > 0 && (
          <div className="space-y-2 pt-2">
            <h4 className="text-xs font-black uppercase tracking-wider text-emerald-800 border-b border-emerald-300 pb-1">
              5. AYUSH / Ayurvedic Clinical Parameters
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px]">
              {Object.entries(summary.ayushParameters).map(([k, v]) => (
                <div key={k} className="p-2 bg-emerald-50/70 rounded border border-emerald-100">
                  <span className="font-bold text-emerald-950 block">{k}</span>
                  <span className="text-slate-700">{String(v)}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Doctor Assessment Box */}
        <div className="p-4 bg-slate-50 rounded-xl border border-slate-300 space-y-1 text-xs">
          <span className="font-black uppercase tracking-wider text-slate-700 block">
            Physician Clinical Notes & Diagnostic Assessment
          </span>
          <p className="text-slate-800 font-medium italic min-h-[40px]">
            {summary.doctorNotes || "__________________________________________________________________________________"}
          </p>
        </div>

        {/* Disclaimer Callout */}
        <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-[10px] text-red-900 space-y-0.5">
          <div className="font-bold flex items-center space-x-1">
            <ShieldAlert className="w-3.5 h-3.5 text-red-700" />
            <span>AI-ASSISTED INTAKE — PHYSICIAN VERIFICATION REQUIRED</span>
          </div>
          <p className="text-red-800">
            This printable document is a reference summary of patient-reported history collected via MedSync. The AI does not diagnose, prescribe, or provide medical decisions. The licensed consulting physician retains full clinical responsibility.
          </p>
        </div>

        {/* Footer Signature Box */}
        <div className="pt-6 flex items-end justify-between text-xs text-slate-600 border-t border-slate-200">
          <div>
            <span>MedSync Health Interoperability Platform</span>
            <span className="block text-[10px] text-slate-400">ISO 27001 / ABDM Sandbox Compliant</span>
          </div>
          <div className="text-center">
            <div className="w-48 border-b border-slate-400 mb-1" />
            <span className="font-bold text-slate-900">Dr. Rajesh Sharma, MD</span>
            <span className="block text-[10px] text-slate-500">Attending Physician / Reg. 45892</span>
          </div>
        </div>

      </div>

    </div>
  );
};
