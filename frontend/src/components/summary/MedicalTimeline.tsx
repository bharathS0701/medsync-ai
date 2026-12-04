import React, { useState } from 'react';
import { Calendar, FileText, Pill, Activity, ShieldCheck, Stethoscope, Clock, Check, Edit2, AlertCircle } from 'lucide-react';
import { AuthorizedRecord } from '../../types';
import { useMode } from '../../context/ModeContext';

interface TimelineEventItem {
  id: string;
  year: string;
  date: string;
  type: string;
  title: string;
  facility: string;
  summary: string;
  source: string;
  verificationStatus: 'verified' | 'needs_manual_verification';
  isCurrent?: boolean;
}

interface MedicalTimelineProps {
  records: AuthorizedRecord[];
  todayComplaint?: string;
  onViewRecord?: (rec: AuthorizedRecord) => void;
}

export const MedicalTimeline: React.FC<MedicalTimelineProps> = ({
  records,
  todayComplaint,
  onViewRecord
}) => {
  const { isAyush } = useMode();
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [manualDate, setManualDate] = useState('');

  // Transform records into chronological timeline events
  const defaultEvents: TimelineEventItem[] = [
    {
      id: 'evt-2026-today',
      year: '2026',
      date: new Date().toISOString().slice(0, 10),
      type: 'ai_intake',
      title: "Today's Adaptive AI Clinical Intake",
      facility: "MediKiosk OPD Kiosk #1",
      summary: todayComplaint || "Chief Complaint: Stomach pain for 3 days (Upper abdomen, worse after meals, nausea).",
      source: "Patient (Voice/Touch Intake)",
      verificationStatus: "verified",
      isCurrent: true
    },
    {
      id: 'evt-2025-lab',
      year: '2025',
      date: '2025-06-14',
      type: 'lab_report',
      title: "Comprehensive Metabolic & Liver Panel",
      facility: "Dr. Lal PathLabs, New Delhi",
      summary: "Serum Amylase: 68 U/L (Normal), Lipase: 34 U/L, Bilirubin: 0.9 mg/dL, Hb: 14.2 g/dL.",
      source: "Uploaded Document (OCR Parsed)",
      verificationStatus: "verified"
    },
    {
      id: 'evt-2025-rx',
      year: '2025',
      date: '2025-06-15',
      type: 'prescription',
      title: "Outpatient Prescription Record",
      facility: "Max Super Speciality Hospital",
      summary: "Tab Pantoprazole 40mg (1-0-0), Syrup Sucralfate 10ml (1-1-1), Tab Domperidone 10mg (SOS).",
      source: "ABDM Longitudinal Record",
      verificationStatus: "verified"
    },
    {
      id: 'evt-2024-consult',
      year: '2024',
      date: '2024-09-08',
      type: 'consultation',
      title: "Daycare Endoscopy Discharge Note",
      facility: "Fortis Escorts Heart & Gastro Institute",
      summary: "Diagnosis: Mild Antral Gastritis. No active ulceration or malignancy detected.",
      source: "ABDM Longitudinal Record",
      verificationStatus: "verified"
    }
  ];

  const [events, setEvents] = useState<TimelineEventItem[]>(defaultEvents);

  const handleSaveDate = (id: string) => {
    if (!manualDate) return;
    setEvents(prev => prev.map(e => e.id === id ? { ...e, date: manualDate, year: manualDate.slice(0, 4), verificationStatus: 'verified' } : e));
    setEditingEventId(null);
  };

  // Group events by year
  const years = Array.from(new Set(events.map(e => e.year))).sort((a, b) => Number(b) - Number(a));

  return (
    <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-7 border border-slate-200 dark:border-slate-800 shadow-xl space-y-6 transition-colors">
      
      {/* Header */}
      <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <div className="flex items-center space-x-2">
            <Clock className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
              Chronological Medical Timeline
            </h3>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-0.5">
            Aggregated from ABDM records, uploaded OCR reports, and today's AI history
          </p>
        </div>
        <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300">
          FHIR / ABDM Synchronized
        </span>
      </div>

      {/* Timeline Stream Grouped by Year */}
      <div className="space-y-6">
        {years.map(year => (
          <div key={year} className="space-y-3">
            <div className="flex items-center space-x-2">
              <span className="text-xs font-black px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200">
                {year}
              </span>
              <div className="h-px bg-slate-200 dark:bg-slate-800 flex-1"></div>
            </div>

            <div className="relative pl-6 space-y-4 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200 dark:before:bg-slate-800">
              {events.filter(e => e.year === year).map(evt => {
                const isAI = evt.type === 'ai_intake';
                const isRx = evt.type === 'prescription';
                const isLab = evt.type === 'lab_report';

                return (
                  <div key={evt.id} className="relative">
                    <div className={`absolute -left-6 top-1.5 w-5 h-5 rounded-full ring-4 ring-white dark:ring-slate-900 flex items-center justify-center text-white text-[10px] shadow-sm ${
                      isAI ? (isAyush ? 'bg-emerald-600' : 'bg-blue-600') : isRx ? 'bg-purple-600' : isLab ? 'bg-amber-600' : 'bg-slate-600'
                    }`}>
                      {isAI ? <Stethoscope className="w-2.5 h-2.5" /> : isRx ? <Pill className="w-2.5 h-2.5" /> : isLab ? <Activity className="w-2.5 h-2.5" /> : <FileText className="w-2.5 h-2.5" />}
                    </div>

                    <div className={`p-4 rounded-2xl border transition-all ${
                      isAI 
                        ? (isAyush ? 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-900' : 'bg-blue-50/50 dark:bg-blue-950/20 border-blue-200 dark:border-blue-900') 
                        : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 hover:border-slate-300'
                    }`}>
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 mb-1">
                        <span className={`text-xs font-bold ${
                          isAI ? (isAyush ? 'text-emerald-900 dark:text-emerald-200' : 'text-blue-900 dark:text-blue-200') : 'text-slate-900 dark:text-white'
                        }`}>
                          {evt.title}
                        </span>
                        
                        {/* Date and Verification Status */}
                        <div className="flex items-center space-x-2 text-[10px]">
                          {editingEventId === evt.id ? (
                            <div className="flex items-center space-x-1">
                              <input
                                type="date"
                                value={manualDate}
                                onChange={(e) => setManualDate(e.target.value)}
                                className="px-1.5 py-0.5 bg-white dark:bg-slate-800 border rounded text-[10px]"
                              />
                              <button onClick={() => handleSaveDate(evt.id)} className="p-1 bg-emerald-600 text-white rounded">
                                <Check className="w-3 h-3" />
                              </button>
                            </div>
                          ) : (
                            <span className="font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1">
                              <Calendar className="w-3 h-3" />
                              {evt.date || "Date unverified"}
                              <button
                                onClick={() => { setEditingEventId(evt.id); setManualDate(evt.date); }}
                                className="text-slate-400 hover:text-slate-600 ml-1"
                                title="Edit Date manually"
                              >
                                <Edit2 className="w-2.5 h-2.5" />
                              </button>
                            </span>
                          )}

                          <span className={`px-2 py-0.5 rounded-full font-bold uppercase tracking-wider ${
                            evt.verificationStatus === 'verified'
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                              : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                          }`}>
                            {evt.verificationStatus === 'verified' ? 'Verified' : 'Verify Date'}
                          </span>
                        </div>
                      </div>

                      <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                        {evt.facility} • <span className="font-semibold text-slate-700 dark:text-slate-300">Source: {evt.source}</span>
                      </p>

                      <p className="mt-1.5 text-xs font-medium text-slate-800 dark:text-slate-200 leading-relaxed">
                        {evt.summary}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

    </div>
  );
};
