import json
import os
import threading
from typing import Dict, Any, List, Optional
from datetime import datetime

class InMemoryMongoCollection:
    """Thread-safe, query-capable in-memory collection mimicking MongoDB API."""
    def __init__(self, name: str, persistence_path: Optional[str] = None):
        self.name = name
        self.persistence_path = persistence_path
        self._lock = threading.RLock()
        self._data: List[Dict[str, Any]] = []
        self._load()

    def _load(self):
        if self.persistence_path and os.path.exists(self.persistence_path):
            try:
                with open(self.persistence_path, "r", encoding="utf-8") as f:
                    self._data = json.load(f)
            except Exception:
                self._data = []

    def _save(self):
        if self.persistence_path:
            try:
                os.makedirs(os.path.dirname(self.persistence_path), exist_ok=True)
                with open(self.persistence_path, "w", encoding="utf-8") as f:
                    json.dump(self._data, f, default=str)
            except Exception:
                pass

    def _matches(self, doc: Dict[str, Any], query: Dict[str, Any]) -> bool:
        for k, v in query.items():
            if k.startswith("$"):
                continue
            if isinstance(v, dict):
                if "$in" in v and doc.get(k) not in v["$in"]:
                    return False
                if "$eq" in v and doc.get(k) != v["$eq"]:
                    return False
                if "$ne" in v and doc.get(k) == v["$ne"]:
                    return False
            elif doc.get(k) != v:
                return False
        return True

    def find(self, query: Optional[Dict[str, Any]] = None, sort: Optional[List] = None) -> List[Dict[str, Any]]:
        with self._lock:
            query = query or {}
            results = [dict(doc) for doc in self._data if self._matches(doc, query)]
            return results

    def find_one(self, query: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        with self._lock:
            for doc in self._data:
                if self._matches(doc, query):
                    return dict(doc)
            return None

    def commit(self):
        """Manually flush to disk after batch operations."""
        with self._lock:
            self._save()

    def insert_one(self, document: Dict[str, Any], save: bool = True):
        with self._lock:
            doc = dict(document)
            if "_id" not in doc:
                doc["_id"] = f"{self.name}_{len(self._data) + 1}_{int(datetime.now().timestamp())}"
            self._data.append(doc)
            if save:
                self._save()
            return doc

    def update_one(self, query: Dict[str, Any], update: Dict[str, Any], upsert: bool = False, save: bool = True) -> bool:
        with self._lock:
            for i, doc in enumerate(self._data):
                if self._matches(doc, query):
                    if "$set" in update:
                        self._data[i].update(update["$set"])
                    else:
                        self._data[i].update(update)
                    if save:
                        self._save()
                    return True
            if upsert:
                new_doc = dict(query)
                if "$set" in update:
                    new_doc.update(update["$set"])
                else:
                    new_doc.update(update)
                self.insert_one(new_doc, save=save)
                return True
            return False

    def delete_one(self, query: Dict[str, Any]) -> bool:
        with self._lock:
            for i, doc in enumerate(self._data):
                if self._matches(doc, query):
                    self._data.pop(i)
                    self._save()
                    return True
            return False

    def delete_many(self, query: Dict[str, Any]) -> int:
        with self._lock:
            original_len = len(self._data)
            self._data = [doc for doc in self._data if not self._matches(doc, query)]
            deleted = original_len - len(self._data)
            if deleted > 0:
                self._save()
            return deleted

    def count_documents(self, query: Optional[Dict[str, Any]] = None) -> int:
        return len(self.find(query))


class DatabaseManager:
    """Manages collections with auto-seeding for prototype hackathon demonstration."""
    def __init__(self):
        import shutil
        import tempfile

        bundled_dir = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "data"))
        storage_dir = bundled_dir
        try:
            os.makedirs(storage_dir, exist_ok=True)
            probe = os.path.join(storage_dir, ".write_test")
            with open(probe, "w") as f:
                f.write("ok")
            os.remove(probe)
        except OSError:
            storage_dir = os.path.join(tempfile.gettempdir(), "medikiosk_data")
            os.makedirs(storage_dir, exist_ok=True)
            if os.path.isdir(bundled_dir):
                for fname in os.listdir(bundled_dir):
                    if fname.endswith(".json"):
                        dst = os.path.join(storage_dir, fname)
                        if not os.path.exists(dst):
                            try:
                                shutil.copy2(os.path.join(bundled_dir, fname), dst)
                            except OSError:
                                pass
        
        self.patients = InMemoryMongoCollection("patients", os.path.join(storage_dir, "patients.json"))
        self.encounters = InMemoryMongoCollection("encounters", os.path.join(storage_dir, "encounters.json"))
        self.conversations = InMemoryMongoCollection("conversations", os.path.join(storage_dir, "conversations.json"))
        self.clinical_histories = InMemoryMongoCollection("clinical_histories", os.path.join(storage_dir, "clinical_histories.json"))
        self.documents = InMemoryMongoCollection("documents", os.path.join(storage_dir, "documents.json"))
        self.timeline_events = InMemoryMongoCollection("timeline_events", os.path.join(storage_dir, "timeline_events.json"))
        self.consents = InMemoryMongoCollection("consents", os.path.join(storage_dir, "consents.json"))
        self.summaries = InMemoryMongoCollection("summaries", os.path.join(storage_dir, "summaries.json"))
        self.users = InMemoryMongoCollection("users", os.path.join(storage_dir, "users.json"))
        self.access_requests = InMemoryMongoCollection("access_requests", os.path.join(storage_dir, "access_requests.json"))
        self.audit_logs = InMemoryMongoCollection("audit_logs", os.path.join(storage_dir, "audit_logs.json"))
        
        self._seed_default_data()

    def _seed_default_data(self):
        from .security import hash_password
        
        # Seed Demo Doctors
        if self.users.count_documents({"role": "DOCTOR"}) == 0:
            self.users.insert_one({
                "userId": "DOC-001",
                "username": "dr.sharma",
                "name": "Dr. Rajesh Sharma",
                "qualification": "MD (Internal Medicine), AIIMS",
                "department": "General Medicine",
                "hospital": "Max Super Speciality Hospital, New Delhi",
                "role": "DOCTOR",
                "passwordHash": hash_password("demo123"),
                "createdAt": datetime.now().isoformat()
            })
            self.users.insert_one({
                "userId": "DOC-002",
                "username": "dr.vaidya",
                "name": "Dr. Ananya Vaidya",
                "qualification": "BAMS, MD (Ayurveda)",
                "department": "AYUSH / Kayachikitsa",
                "hospital": "All India Institute of Ayurveda",
                "role": "DOCTOR",
                "passwordHash": hash_password("demo123"),
                "createdAt": datetime.now().isoformat()
            })
        else:
            # Ensure demo doctor password hashes stay synced with active SECRET_KEY
            demo_hash = hash_password("demo123")
            self.users.update_one({"userId": "DOC-001"}, {"$set": {"passwordHash": demo_hash}})
            self.users.update_one({"userId": "DOC-002"}, {"$set": {"passwordHash": demo_hash}})

        # Seed Demo Patient & Encounter
        if self.patients.count_documents({"patientId": "P1045"}) == 0:
            self.patients.insert_one({
                "patientId": "P1045",
                "abhaNumber": "DEMO-ABHA-1045",
                "abhaAddress": "ramesh.kumar@abdm",
                "name": "Ramesh Kumar",
                "gender": "Male",
                "age": 45,
                "phone": "+91 98765 43210",
                "language": "en",
                "mode": "allopathy",
                "verified": True,
                "createdAt": datetime.now().isoformat()
            })

        if self.encounters.count_documents({"encounterId": "E2026-001"}) == 0:
            self.encounters.insert_one({
                "encounterId": "E2026-001",
                "tokenNumber": "247",
                "patientId": "P1045",
                "patientName": "Ramesh Kumar",
                "abhaNumber": "DEMO-ABHA-1045",
                "department": "General Medicine",
                "doctorAssigned": "DOC-001",
                "status": "WAITING_FOR_CONSULTATION",  # INTAKE_IN_PROGRESS, INTAKE_COMPLETED, ACCESS_REQUESTED, ACCESS_APPROVED, CONSULTATION_COMPLETED
                "mode": "allopathy",
                "chiefComplaintSummary": "Stomach pain for 3 days (Upper abdomen)",
                "intakeCompleted": True,
                "accessStatus": "NOT_REQUESTED",  # NOT_REQUESTED, REQUESTED, APPROVED, DENIED
                "createdAt": datetime.now().isoformat()
            })

        # Seed additional encounter for queue realism
        if self.encounters.count_documents({"encounterId": "E2026-002"}) == 0:
            self.encounters.insert_one({
                "encounterId": "E2026-002",
                "tokenNumber": "248",
                "patientId": "P1046",
                "patientName": "Priya Sundaram",
                "abhaNumber": "DEMO-ABHA-1046",
                "department": "General Medicine",
                "doctorAssigned": "DOC-001",
                "status": "INTAKE_IN_PROGRESS",
                "mode": "allopathy",
                "chiefComplaintSummary": "Fever and dry cough for 2 days",
                "intakeCompleted": False,
                "accessStatus": "NOT_REQUESTED",
                "createdAt": datetime.now().isoformat()
            })

db = DatabaseManager()
