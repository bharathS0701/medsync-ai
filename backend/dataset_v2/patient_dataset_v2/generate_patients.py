import json
import random
from datetime import datetime, timedelta
from faker import Faker

fake = Faker("en_IN")
Faker.seed(42)
random.seed(42)

NUM_PATIENTS = 500
NUM_WITH_AYURVEDA_PROFILE = 250

GENDERS = ["Male", "Female", "Other"]
BLOOD_TYPES = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"]

DIAGNOSES = [
    "Hypertension", "Type 2 Diabetes Mellitus", "Asthma", "Migraine",
    "Gastroesophageal Reflux Disease", "Hypothyroidism", "Hyperlipidemia",
    "Anxiety Disorder", "Osteoarthritis", "Chronic Kidney Disease Stage 2",
    "Seasonal Allergic Rhinitis", "Iron Deficiency Anemia", "Acute Bronchitis",
    "Urinary Tract Infection", "Lower Back Pain", "Insomnia",
    "Depression", "Obesity", "Coronary Artery Disease", "Peptic Ulcer Disease",
    "Rheumatoid Arthritis", "Psoriasis", "Chronic Sinusitis", "Vitamin D Deficiency",
    "Atrial Fibrillation", "COPD", "Eczema", "Gout", "Fatty Liver Disease",
    "Sleep Apnea"
]

MEDICATIONS = [
    ("Amlodipine", "5mg", "Once daily"),
    ("Metformin", "500mg", "Twice daily"),
    ("Salbutamol Inhaler", "100mcg", "As needed"),
    ("Sumatriptan", "50mg", "As needed"),
    ("Omeprazole", "20mg", "Once daily"),
    ("Levothyroxine", "50mcg", "Once daily, morning"),
    ("Atorvastatin", "10mg", "Once daily at night"),
    ("Sertraline", "50mg", "Once daily"),
    ("Paracetamol", "650mg", "Thrice daily as needed"),
    ("Losartan", "50mg", "Once daily"),
    ("Cetirizine", "10mg", "Once daily"),
    ("Ferrous Sulfate", "325mg", "Once daily"),
    ("Azithromycin", "500mg", "Once daily for 3 days"),
    ("Nitrofurantoin", "100mg", "Twice daily for 5 days"),
    ("Ibuprofen", "400mg", "Twice daily as needed"),
    ("Melatonin", "3mg", "Once daily at bedtime"),
    ("Escitalopram", "10mg", "Once daily"),
    ("Orlistat", "120mg", "Thrice daily with meals"),
    ("Clopidogrel", "75mg", "Once daily"),
    ("Pantoprazole", "40mg", "Once daily"),
    ("Methotrexate", "7.5mg", "Once weekly"),
    ("Betamethasone Cream", "0.05%", "Twice daily on affected area"),
    ("Fluticasone Nasal Spray", "50mcg", "Twice daily"),
    ("Cholecalciferol", "60000 IU", "Once weekly"),
    ("Apixaban", "5mg", "Twice daily"),
    ("Tiotropium Inhaler", "18mcg", "Once daily"),
    ("Hydrocortisone Cream", "1%", "Twice daily"),
    ("Allopurinol", "100mg", "Once daily"),
]

VISIT_REASONS = [
    "Routine checkup", "Follow-up visit", "Annual physical exam",
    "Complaint of fever", "Medication review", "Lab results discussion",
    "Chronic disease management", "Vaccination", "Pre-surgical evaluation",
    "Post-operative follow-up", "New symptom evaluation", "Referral consultation",
]

DOCTORS = [f"Dr. {fake.last_name()}" for _ in range(25)]
DEPARTMENTS = ["General Medicine", "Cardiology", "Endocrinology", "Orthopedics",
               "Pulmonology", "Dermatology", "ENT", "Psychiatry", "Nephrology",
               "Gastroenterology", "Rheumatology"]

CITIES_STATES = [
    ("Chennai", "Tamil Nadu"), ("Coimbatore", "Tamil Nadu"), ("Bengaluru", "Karnataka"),
    ("Hyderabad", "Telangana"), ("Mumbai", "Maharashtra"), ("Pune", "Maharashtra"),
    ("Delhi", "Delhi"), ("Kolkata", "West Bengal"), ("Ahmedabad", "Gujarat"),
    ("Kochi", "Kerala"), ("Madurai", "Tamil Nadu"), ("Vijayawada", "Andhra Pradesh"),
]

ALLERGIES = ["Penicillin", "Peanuts", "Pollen", "Dust mites", "Latex", "Sulfa drugs",
             "None reported", "Shellfish", "Aspirin"]

FAMILY_CONDITIONS = [
    "Type 2 Diabetes Mellitus", "Hypertension", "Coronary Artery Disease", "Stroke",
    "Asthma", "Thyroid Disorder", "Obesity", "Cancer (site unspecified)",
    "Rheumatoid Arthritis", "Kidney Disease", "Tuberculosis", "Depression/Anxiety",
    "Osteoporosis", "Migraine", "Epilepsy", "None reported",
]
FAMILY_RELATIONS = ["Father", "Mother", "Paternal Grandfather", "Paternal Grandmother",
                     "Maternal Grandfather", "Maternal Grandmother", "Sibling"]

DIET_TYPES = ["Vegetarian", "Non-vegetarian", "Eggetarian", "Vegan"]
ACTIVITY_LEVELS = ["Sedentary", "Lightly active", "Moderately active", "Very active"]
SLEEP_QUALITY = ["Sound sleep", "Disturbed sleep", "Difficulty falling asleep",
                  "Frequent waking at night", "Excessive daytime sleepiness"]
BOWEL_HABITS = ["Regular, once daily", "Irregular", "Constipation-prone",
                "Loose stools/frequent", "Bloating after meals"]
WATER_INTAKE = ["<1 litre/day", "1-2 litres/day", "2-3 litres/day", ">3 litres/day"]
OCCUPATION_TYPES = ["Desk job / IT professional", "Student", "Homemaker",
                     "Manual labourer", "Business owner", "Healthcare worker",
                     "Teacher", "Retired", "Driver", "Farmer"]

PRAKRITI_TYPES = ["Vata", "Pitta", "Kapha", "Vata-Pitta", "Pitta-Kapha", "Vata-Kapha",
                   "Tridoshic (Vata-Pitta-Kapha)"]
AGNI_TYPES = ["Sama Agni (balanced)", "Vishama Agni (irregular)",
              "Tikshna Agni (sharp/excessive)", "Manda Agni (slow/weak)"]
RASA_PREFERENCE = ["Sweet (Madhura)", "Sour (Amla)", "Salty (Lavana)", "Pungent (Katu)",
                    "Bitter (Tikta)", "Astringent (Kashaya)"]
NADI_FINDINGS = ["Vata Nadi - fast, thin, irregular", "Pitta Nadi - moderate, jumping like a frog",
                  "Kapha Nadi - slow, steady, gliding like a swan",
                  "Mixed Vata-Pitta Nadi", "Mixed Pitta-Kapha Nadi"]
JIHVA_FINDINGS = ["Coated white tongue (Kapha)", "Reddish, dry tongue (Pitta)",
                   "Rough, cracked tongue (Vata)", "Pale tongue with scalloped edges",
                   "Clean, pink tongue - no significant coating"]
AYURVEDA_TREATMENTS = [
    "Triphala churna - at bedtime", "Ashwagandha capsules - for stress management",
    "Panchakarma - Virechana therapy recommended", "Abhyanga (oil massage) - twice weekly",
    "Dashamoola kashayam - twice daily", "Chyawanprash - once daily for immunity",
    "Yoga and Pranayama - 30 min daily advised", "Hingvastak churna - before meals",
    "Nasya therapy for sinus congestion", "Shirodhara - for anxiety/insomnia",
    "Guduchi (Giloy) tablets - for immunity", "Diet modification per Prakriti advised",
]
ADDICTION_HABITS = ["None", "Occasional alcohol", "Regular alcohol consumption",
                     "Smoking - 5-10 cigarettes/day", "Tobacco chewing", "Occasional smoking"]
STRESS_LEVELS = ["Low", "Moderate", "High"]


def random_date(start_year=2022, end_year=2026):
    start = datetime(start_year, 1, 1)
    end = datetime(end_year, 8, 29)
    delta = end - start
    return start + timedelta(days=random.randint(0, delta.days))


def gen_vitals_reading(base_date):
    return {
        "date": base_date.strftime("%Y-%m-%d"),
        "blood_pressure": f"{random.randint(105, 150)}/{random.randint(65, 95)} mmHg",
        "heart_rate_bpm": random.randint(58, 100),
        "temperature_c": round(random.uniform(36.2, 38.0), 1),
        "respiratory_rate": random.randint(12, 20),
        "spo2_percent": random.randint(94, 100),
        "weight_kg": round(random.uniform(45, 100), 1),
        "height_cm": round(random.uniform(150, 190), 1),
    }


def gen_abha_id(used_ids):
    while True:
        digits = "".join(str(random.randint(0, 9)) for _ in range(14))
        if digits not in used_ids:
            used_ids.add(digits)
            # Real ABHA numbers are displayed in 2-4-4-4 grouping
            formatted = f"{digits[0:2]}-{digits[2:6]}-{digits[6:10]}-{digits[10:14]}"
            return formatted


def gen_family_history():
    num = random.randint(1, 3)
    entries = []
    for _ in range(num):
        entries.append({
            "relation": random.choice(FAMILY_RELATIONS),
            "condition": random.choice(FAMILY_CONDITIONS),
        })
    return entries


def gen_lifestyle():
    return {
        "occupation": random.choice(OCCUPATION_TYPES),
        "diet_type": random.choice(DIET_TYPES),
        "meal_pattern": random.choice(
            ["2 meals/day", "3 meals/day", "3 meals + frequent snacking", "Irregular meal timings"]
        ),
        "water_intake": random.choice(WATER_INTAKE),
        "physical_activity_level": random.choice(ACTIVITY_LEVELS),
        "exercise_routine": random.choice(
            ["None", "Walking 20-30 min/day", "Yoga 3x/week", "Gym 4-5x/week",
             "Sports on weekends", "Home workouts occasionally"]
        ),
        "sleep_hours_per_night": round(random.uniform(4.5, 9.0), 1),
        "sleep_quality": random.choice(SLEEP_QUALITY),
        "bowel_habits": random.choice(BOWEL_HABITS),
        "stress_level": random.choice(STRESS_LEVELS),
        "addictions": random.choice(ADDICTION_HABITS),
        "screen_time_hours_per_day": random.randint(1, 12),
    }


def gen_ayurveda_assessment():
    return {
        "prakriti_constitution": random.choice(PRAKRITI_TYPES),
        "current_dosha_imbalance": random.choice(
            ["Vata vitiation", "Pitta vitiation", "Kapha vitiation",
             "Vata-Pitta vitiation", "Pitta-Kapha vitiation", "No significant vitiation"]
        ),
        "agni_status": random.choice(AGNI_TYPES),
        "rasa_preference": random.sample(RASA_PREFERENCE, k=random.randint(1, 2)),
        "nadi_pariksha_finding": random.choice(NADI_FINDINGS),
        "jihva_pariksha_finding": random.choice(JIHVA_FINDINGS),
        "menstrual_history": random.choice(
            ["Regular cycle", "Irregular cycle", "Menopausal", "Not applicable"]
        ),
        "recommended_treatments": random.sample(
            AYURVEDA_TREATMENTS, k=random.randint(1, 3)
        ),
        "assessment_date": random_date(2024, 2026).strftime("%Y-%m-%d"),
        "consulting_vaidya": f"Dr. {fake.last_name()} (BAMS)",
    }


def gen_patient(index, abha_id, include_ayurveda_profile):
    gender = random.choice(GENDERS)
    if gender == "Male":
        first_name = fake.first_name_male()
    elif gender == "Female":
        first_name = fake.first_name_female()
    else:
        first_name = fake.first_name()
    last_name = fake.last_name()
    dob = fake.date_of_birth(minimum_age=1, maximum_age=90)
    city, state = random.choice(CITIES_STATES)

    num_visits = random.randint(1, 5)
    visit_dates = sorted([random_date() for _ in range(num_visits)])

    visit_history = []
    for vd in visit_dates:
        visit_history.append({
            "visit_date": vd.strftime("%Y-%m-%d"),
            "reason": random.choice(VISIT_REASONS),
            "department": random.choice(DEPARTMENTS),
            "attending_doctor": random.choice(DOCTORS),
            "notes": fake.sentence(nb_words=12),
        })

    num_diagnoses = random.randint(1, 3)
    diagnoses = []
    chosen_diag = random.sample(DIAGNOSES, num_diagnoses)
    for d in chosen_diag:
        diagnoses.append({
            "condition": d,
            "diagnosed_date": random_date().strftime("%Y-%m-%d"),
            "status": random.choice(["Active", "Resolved", "Chronic - Managed"]),
            "severity": random.choice(["Mild", "Moderate", "Severe"]),
        })

    num_meds = random.randint(1, 4)
    medications = []
    for name, dose, freq in random.sample(MEDICATIONS, num_meds):
        medications.append({
            "name": name,
            "dosage": dose,
            "frequency": freq,
            "prescribed_date": random_date().strftime("%Y-%m-%d"),
            "prescribing_doctor": random.choice(DOCTORS),
        })

    vitals_history = [gen_vitals_reading(vd) for vd in visit_dates]

    patient = {
        "_id": f"PAT{str(index).zfill(5)}",
        "abha_id": abha_id,
        "personal_info": {
            "first_name": first_name,
            "last_name": last_name,
            "gender": gender,
            "date_of_birth": dob.strftime("%Y-%m-%d"),
            "age": datetime(2026, 8, 29).year - dob.year,
            "blood_type": random.choice(BLOOD_TYPES),
            "phone": fake.phone_number(),
            "email": fake.unique.email(),
            "address": {
                "city": city,
                "state": state,
                "country": "India",
                "pincode": fake.postcode(),
            },
            "emergency_contact": {
                "name": fake.name(),
                "relationship": random.choice(["Spouse", "Parent", "Sibling", "Child", "Friend"]),
                "phone": fake.phone_number(),
            },
            "insurance_provider": random.choice(
                ["Star Health", "HDFC Ergo", "ICICI Lombard", "Niva Bupa", "Self-pay", "Employer Group Plan"]
            ),
            "registered_on": random_date(2018, 2023).strftime("%Y-%m-%d"),
        },
        "medical_report": {
            "allergies": random.sample(ALLERGIES, k=random.randint(1, 2)),
            "diagnoses": diagnoses,
            "medications": medications,
            "vitals_history": vitals_history,
            "visit_history": visit_history,
        },
    }

    if include_ayurveda_profile:
        patient["family_history"] = gen_family_history()
        patient["lifestyle"] = gen_lifestyle()
        patient["ayurveda_assessment"] = gen_ayurveda_assessment()

    return patient


def main():
    fake.unique.clear()

    used_abha = set()
    ayurveda_indices = set(random.sample(range(1, NUM_PATIENTS + 1), NUM_WITH_AYURVEDA_PROFILE))

    patients = []
    for i in range(1, NUM_PATIENTS + 1):
        abha_id = gen_abha_id(used_abha)
        include_ayurveda = i in ayurveda_indices
        patients.append(gen_patient(i, abha_id, include_ayurveda))

    # Single MongoDB-import-ready JSON array file (mongoimport --jsonArray)
    with open("/home/claude/patients.json", "w") as f:
        json.dump(patients, f, indent=2)

    with_ayurveda = sum(1 for p in patients if "ayurveda_assessment" in p)
    print(f"Generated {len(patients)} patients total.")
    print(f"Patients with family history / lifestyle / ayurveda profile: {with_ayurveda}")
    print("Sample ayurveda-profile record:")
    sample = next(p for p in patients if "ayurveda_assessment" in p)
    print(json.dumps(sample, indent=2)[:2000])


if __name__ == "__main__":
    main()
