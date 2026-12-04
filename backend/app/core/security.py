import hashlib
import hmac
import base64
import json
import time
from typing import Optional, Dict, Any
from .config import settings

def hash_password(password: str) -> str:
    """Hash password using SHA-256 with project secret salt."""
    salt = settings.SECRET_KEY[:16]
    salted = f"{salt}{password}".encode("utf-8")
    return hashlib.sha256(salted).hexdigest()

def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verify plain password against hashed password."""
    return hash_password(plain_password) == hashed_password

def create_access_token(data: Dict[str, Any], expires_delta: Optional[int] = None) -> str:
    """Create a lightweight signed JWT-compatible token."""
    to_encode = data.copy()
    expire = int(time.time()) + (expires_delta or settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60)
    to_encode.update({"exp": expire})
    
    header = {"alg": "HS256", "typ": "JWT"}
    
    encoded_header = base64.urlsafe_b64encode(json.dumps(header).encode()).decode().rstrip("=")
    encoded_payload = base64.urlsafe_b64encode(json.dumps(to_encode).encode()).decode().rstrip("=")
    
    signature_base = f"{encoded_header}.{encoded_payload}".encode()
    signature = hmac.new(settings.SECRET_KEY.encode(), signature_base, hashlib.sha256).digest()
    encoded_signature = base64.urlsafe_b64encode(signature).decode().rstrip("=")
    
    return f"{encoded_header}.{encoded_payload}.{encoded_signature}"

def decode_access_token(token: str) -> Optional[Dict[str, Any]]:
    """Decode and verify token validity."""
    try:
        parts = token.split(".")
        if len(parts) != 3:
            return None
        encoded_header, encoded_payload, encoded_signature = parts
        
        # Verify signature
        signature_base = f"{encoded_header}.{encoded_payload}".encode()
        expected_sig = hmac.new(settings.SECRET_KEY.encode(), signature_base, hashlib.sha256).digest()
        actual_sig = base64.urlsafe_b64decode(encoded_signature + "=" * (-len(encoded_signature) % 4))
        
        if not hmac.compare_digest(expected_sig, actual_sig):
            return None
        
        payload_bytes = base64.urlsafe_b64decode(encoded_payload + "=" * (-len(encoded_payload) % 4))
        payload = json.loads(payload_bytes.decode())
        
        if payload.get("exp") and payload["exp"] < int(time.time()):
            return None  # Expired
            
        return payload
    except Exception:
        return None
