# Synthetic Patient Dataset — v2 (500 records, enriched)

All data is fully synthetic — no real patients are represented.

## Files
- **patients_final.json** — JSON array of all 500 patient documents.
- **patients_final.ndjson** — newline-delimited JSON, ready for `mongoimport`.
- **images/** — placeholder PNGs (avatar photo, X-ray, ultrasound) for the 5 sample patients with full diagnostic workups. Each image is clearly labeled "synthetic placeholder / not a real photo" — these are generated graphics, not real medical scans.
- **generate_patients.py**, **patch_indian_names.py**, **enrich_stage2.py** — the scripts used to build this dataset, in case you want to regenerate or tweak it.

## What's new vs. the first version
| Feature | Coverage |
|---|---|
| Indian names (first + last) for all patients | All 500 |
| 14-digit ABHA ID (`abha_id`, formatted `XX-XXXX-XXXX-XXXX`) | All 500 |
| `family_history`, `lifestyle`, `ayurveda_assessment` blocks | 250 of 500 (`patient_type: "ayurveda"`) |
| `detailed_medical_reports` (photo + X-ray + blood test + blood panel + urine test + physical exam + basic imaging) | 3 ayurveda patients + 2 ordinary patients |

The other 250 patients (`patient_type: "ordinary"`) keep only the original allopathic-style `medical_report` block (diagnoses, medications, vitals, visit history) — no ayurveda fields.

## Schema additions

**Every patient** now also has:
```json
"abha_id": "78-2841-0672-7520"
```

**Ayurveda patients (250)** additionally have:
```json
"family_history": [ { "relation": "Mother", "condition": "Kidney Disease" } ],
"lifestyle": {
  "occupation", "diet_type", "meal_pattern", "water_intake",
  "physical_activity_level", "exercise_routine", "sleep_hours_per_night",
  "sleep_quality", "bowel_habits", "stress_level", "addictions",
  "screen_time_hours_per_day"
},
"ayurveda_assessment": {
  "prakriti_constitution", "current_dosha_imbalance", "agni_status",
  "rasa_preference", "nadi_pariksha_finding", "jihva_pariksha_finding",
  "menstrual_history", "recommended_treatments", "assessment_date",
  "consulting_vaidya"
},
"patient_type": "ayurveda"
```

**5 sample patients (3 ayurveda: check `patient_type`, 2 ordinary)** additionally have:
```json
"detailed_medical_reports": {
  "photo": "images/PAT00081_photo.png",
  "physical_exam": { "date", "examining_doctor", "general_appearance",
                      "cardiovascular", "respiratory", "abdomen",
                      "neurological", "blood_pressure", "pulse_rate_bpm" },
  "xray": { "date", "type", "image", "findings", "radiologist" },
  "blood_test": { "date", "hemoglobin_g_dl", "wbc_count_per_ul",
                   "platelet_count_per_ul", "esr_mm_hr", "lab" },
  "blood_panel": { "date", "fasting_glucose_mg_dl", "post_prandial_glucose_mg_dl",
                    "total_cholesterol_mg_dl", "hdl_mg_dl", "ldl_mg_dl",
                    "triglycerides_mg_dl", "alt_sgpt_u_l", "ast_sgot_u_l",
                    "total_bilirubin_mg_dl", "urea_mg_dl", "creatinine_mg_dl",
                    "tsh_uiu_ml", "lab" },
  "urine_test": { "date", "color", "appearance", "ph", "specific_gravity",
                   "protein", "glucose", "ketones", "rbc_per_hpf",
                   "pus_cells_per_hpf", "lab" },
  "basic_imaging": { "date", "type", "image", "findings", "radiologist" },
  "report_note": "..."
}
```

The 5 sample patients are: **PAT00081, PAT00226, PAT00356** (ayurveda) and **PAT00210, PAT00318** (ordinary).

## Import into MongoDB
```bash
mongoimport --db=hospital_db --collection=patients --file=patients_final.ndjson
```
or with the array file:
```bash
mongoimport --db=hospital_db --collection=patients --file=patients_final.json --jsonArray
```

If you also want the image files served/linked from the app, copy the `images/` folder alongside your app and store/serve the `image` path values as-is, or upload them to GridFS / S3 / blob storage and swap the path values for URLs.

## Notes on the images
Real X-ray, ultrasound, or diagnostic images can't be fabricated to look like genuine scans of a real person — the placeholders here are simple generated graphics (labeled as such) that fill the `image` field so your schema/UI can be tested end-to-end. Swap in real (de-identified, consented) or stock medical images if you need visually realistic scans for a demo.
