---
title: MedSync AI
emoji: 🏥
colorFrom: blue
colorTo: green
sdk: docker
app_port: 7860
pinned: false
---

# MEDIKIOSK: AI-Assisted Adaptive Clinical History & Medical Timeline Platform

**Live Website:** https://medsync-ai-ten.vercel.app

MediKiosk is a patient-facing clinical intake platform built for healthcare settings and hackathon demonstrations. It features a conversational, **adaptive follow-up questioning AI** that dynamically gathers, extracts, and structures patient-reported medical histories prior to OPD consultations, while maintaining an immutable clinical safety boundary: **The AI does NOT diagnose, prescribe, or replace a doctor; the physician is the final clinical decision-maker.**

---

## 1. Project Overview & Architecture

```
                                  PATIENT
                                     │
                     ┌───────────────┴───────────────┐
                     ▼                               ▼
            Login / Identification            Consent Screen
            (ABHA ID / Demo P1001)           (DISHA Compliant)
                     │
                     ▼
            Select Care Mode (Allopathy 🩺 Blue vs. AYUSH 🌿 Green)
                     │
                     ▼
            Adaptive AI Conversation (Google GenAI / Structured Schema)
            ├── Speech-to-Text (Microphone) & Text-to-Speech (Speaker)
            ├── Non-blocking Asynchronous Multi-turn State
            └── Deterministic Safety Layer (Red-flag Emergency Detection)
                     │
                     ▼
            Structured Clinical State & Table-ization (With Source & Verification)
                     │
                     ▼
            Medical Document Upload & OCR (With Local Ollama / Manual Verification)
                     │
                     ▼
            Chronological Medical Timeline (2024–2026 Aggregated Records)
                     │
                     ▼
            Physician Summary & Printable A4 PDF Intake Sheet
                     │
                     ▼
            Doctor Dashboard (Real-time Access Request & Clinical Confirmation)
```

---

## 2. Core Feature: Adaptive AI Conversation

Unlike static questionnaires with fixed question sequences, **MediKiosk never asks repetitive or irrelevant questions**.

### How Adaptive Questioning Works:
1. **Separation of State**:
   * **Conversation State**: Messages, interaction turn IDs, timestamps.
   * **Clinical State (Owned by Backend)**: Structured dictionary (`chiefComplaint`, `onset`, `duration`, `location`, `character`, `severity`, `timing`, `aggravatingFactors`, `relievingFactors`, `associatedSymptoms`, `pastMedicalHistory`, `pastSurgicalHistory`, `medications`, `allergies`, `familyHistory`, `personalHistory`, `reviewOfSystems`).
2. **Multi-Slot Extraction in a Single Turn**:
   * If a patient responds: *"I have fever since yesterday and I took paracetamol"*, the system extracts `chiefComplaint = Fever`, `duration = 1 day`, and `medication = Paracetamol`.
   * It **never** asks: *"Do you have fever?"* or *"When did it start?"*.
3. **Complaint-Specific Parameters (`clinical_parameters.json`)**:
   * Evaluates clinically relevant parameters for **Stomach Pain**, **Chest Pain**, **Headache**, **Fever**, and **AYUSH Constitutional** profiles.
4. **Structured JSON Output Schema**:
   ```json
   {
     "status": "continue | complete | red_flag",
     "extracted": {
       "chiefComplaint": "Stomach pain",
       "duration": "3 days",
       "location": "Upper abdomen",
       "aggravatingFactors": ["Worse after eating"]
     },
     "nextQuestion": "Have you experienced nausea or vomiting?",
     "targetParameter": "associatedSymptoms",
     "redFlags": [],
     "confidence": "high"
   }
   ```

---

## 3. Technology Stack

* **Frontend**: React 18, TypeScript, Vite 6, Tailwind CSS 3.4, Lucide React, jsPDF, Web Speech API (STT/TTS).
* **Backend**: Python 3.13, FastAPI, Uvicorn, Pydantic v2, Python-Multipart.
* **AI & NLP**: Google GenAI SDK (`google-genai`), Structured Output JSON, Local Deterministic Fallback Engine.
* **Database**: MongoDB / Resilient In-Memory Persistent Store.
* **Document Processing & OCR**: Tesseract OCR, Ollama + Llama 3.2 structuring with mandatory manual verification.
* **Authentication & Authorization**: JWT Tokens (HS256), Role-Based Access Control (`PATIENT`, `DOCTOR`), Granular Consent artefacts.

---

## 4. Setup & Running Instructions

### 1-Click Launch (Windows)
Double-click `run_app.bat` in the root folder, or run:
```cmd
run_app.bat
```

### Manual Execution

#### Backend (FastAPI on Port 8000)
```cmd
cd backend
py -m pip install -r requirements.txt
py -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```
*API Interactive Swagger Docs: [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs)*

#### Frontend (React Vite on Port 5173)
```cmd
cd frontend
npm install
npm run dev
```
*Application UI: [http://localhost:5173](http://localhost:5173)*

---

## 5. Environment Variables Configuration

Create a `.env` file in `backend/` (or copy from `.env.example`):
```ini
PROJECT_NAME="MEDIKIOSK API"
SECRET_KEY="medikiosk-super-secret-jwt-key-2026"
ACCESS_TOKEN_EXPIRE_MINUTES=1440

# Google Gemini API Key (Leave blank to use built-in adaptive logic engine)
GEMINI_API_KEY=""
GEMINI_MODEL="gemini-2.5-flash"

# MongoDB (Optional - falls back to resilient storage)
MONGODB_URI="mongodb://localhost:27017"

# Local Ollama LLM for Document OCR Structuring (Optional)
OLLAMA_BASE_URL="http://localhost:11434"
OLLAMA_MODEL="llama3.2"

# Mock ABDM Mode
MOCK_ABDM=true
```

---

## 6. Complete Hackathon Demo Scenario

1. **Start Encounter**: Open [http://localhost:5173](http://localhost:5173) and click **"Start Patient Intake"**.
2. **Identification & Consent**: Enter ABHA ID `DEMO-ABHA-1045` (Ramesh Kumar, 45/M) -> Click **"I Agree & Give Consent"**.
3. **Adaptive Conversation**:
   * Patient: *"I have stomach pain."*
   * AI: *"When did the Stomach pain start?"*
   * Patient: *"Three days ago."*
   * AI: *"Where exactly do you feel the pain?"*
   * Patient: *"Upper abdomen."*
   * AI: *"Does eating make the pain worse, better, or have no effect?"*
   * Patient: *"It becomes worse after eating."*
   * AI: *"Have you experienced nausea or vomiting?"*
   * Patient: *"I feel nauseous but haven't vomited."*
   * AI: *"How severe is the pain (mild, moderate, or severe)?"*
   * Patient: *"Moderate."*
   * AI: Completes interview and compiles structured clinical state!
4. **Medical Timeline**: View chronological history across 2024, 2025, and 2026.
5. **Table-ization**: Inspect structured parameter table with Source and Verification tags.
6. **Doctor Portal**: Log in as `dr.sharma` / `demo123`, request patient consent access, unlock records, edit/verify parameters, and confirm consultation!

---

## 7. Demo Credentials

| Role | Username / ID | Password | Action |
|---|---|---|---|
| **Patient** | `DEMO-ABHA-1045` (or `P1001`) | *(Auto-verified)* | Runs adaptive intake & gives consent |
| **Allopathy Doctor** | `dr.sharma` | `demo123` | Inspects queue, reviews timeline, edits/verifies tables |
| **AYUSH Doctor** | `dr.vaidya` | `demo123` | Evaluates Prakriti, Agni, and Ayurvedic parameters |

---

## 8. Safety & Compliance Rules

> [!IMPORTANT]
> **Clinical Safety Mandate**: MediKiosk does not diagnose, prescribe, or provide medical treatment. All extracted fields and summaries are clearly watermarked as **"AI-ASSISTED INTAKE — PHYSICIAN VERIFICATION REQUIRED"**. In case of emergency keywords (severe chest pain, breathing difficulty, stroke symptoms), the system halts routine intake and triggers immediate triage escalation.
