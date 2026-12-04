import React, { createContext, useContext, useState } from 'react';
import { PatientInfo, DoctorInfo, UserRole } from '../types';

export type AppView = 'landing' | 'patient_flow' | 'doctor_portal' | 'waiting_room';
export type PatientStep = 'identify' | 'consent' | 'history' | 'documents' | 'records' | 'summary' | 'waiting';

interface AuthContextType {
  activeRole: UserRole | null;
  patient: PatientInfo | null;
  doctor: DoctorInfo | null;
  currentView: AppView;
  patientStep: PatientStep;
  activeEncounterId: string;
  setActiveEncounterId: (id: string) => void;
  setPatientStep: (step: PatientStep) => void;
  setCurrentView: (view: AppView) => void;
  loginPatient: (patientData: PatientInfo) => void;
  loginDoctor: (doctorData: DoctorInfo) => void;
  logout: () => void;
  launchDemoScenario: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activeRole, setActiveRole] = useState<UserRole | null>(null);
  const [patient, setPatient] = useState<PatientInfo | null>(null);
  const [doctor, setDoctor] = useState<DoctorInfo | null>(null);
  const [currentView, setCurrentView] = useState<AppView>('landing');
  const [patientStep, setPatientStep] = useState<PatientStep>('identify');
  const [activeEncounterId, setActiveEncounterId] = useState<string>('ENC-P1045');

  const loginPatient = (patientData: PatientInfo) => {
    setPatient(patientData);
    setActiveRole('PATIENT');
    setActiveEncounterId(`ENC-${patientData.patientId}-${Date.now()}`);
    setCurrentView('patient_flow');
    setPatientStep('consent');
  };

  const loginDoctor = (doctorData: DoctorInfo) => {
    setDoctor(doctorData);
    setActiveRole('DOCTOR');
    setCurrentView('doctor_portal');
  };

  const logout = () => {
    setPatient(null);
    setDoctor(null);
    setActiveRole(null);
    setCurrentView('landing');
    setPatientStep('identify');
  };

  const launchDemoScenario = () => {
    // 1-Click Launch demo patient with fresh clinical intake session
    const demoPatient: PatientInfo = {
      patientId: 'P1045',
      abhaNumber: 'DEMO-ABHA-1045',
      abhaAddress: 'ramesh.kumar@abdm',
      name: 'Ramesh Kumar',
      gender: 'Male',
      age: 45,
      phone: '+91 98765 43210',
      language: 'en',
      mode: 'allopathy',
      verified: true
    };
    setPatient(demoPatient);
    setActiveRole('PATIENT');
    setActiveEncounterId(`ENC-P1045-${Date.now()}`);
    setCurrentView('patient_flow');
    setPatientStep('history');
  };

  return (
    <AuthContext.Provider
      value={{
        activeRole,
        patient,
        doctor,
        currentView,
        patientStep,
        activeEncounterId,
        setActiveEncounterId,
        setPatientStep,
        setCurrentView,
        loginPatient,
        loginDoctor,
        logout,
        launchDemoScenario
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
