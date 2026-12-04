from fastapi import FastAPI, Request, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
import os

from .core.config import settings
from .routes import auth, abdm, consent, history, documents, summary, access, doctor, audit, encounters, timeline, conversation

app = FastAPI(
    title="MEDIKIOSK API",
    version=settings.VERSION,
    description="MediKiosk - AI-Assisted Adaptive Clinical History & Medical Timeline Platform"
)

# CORS configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount Routers
app.include_router(conversation.router, prefix=settings.API_V1_STR)
app.include_router(auth.router, prefix=settings.API_V1_STR)
app.include_router(abdm.router, prefix=settings.API_V1_STR)
app.include_router(consent.router, prefix=settings.API_V1_STR)
app.include_router(encounters.router, prefix=settings.API_V1_STR)
app.include_router(history.router, prefix=settings.API_V1_STR)
app.include_router(documents.router, prefix=settings.API_V1_STR)
app.include_router(timeline.router, prefix=settings.API_V1_STR)
app.include_router(summary.router, prefix=settings.API_V1_STR)
app.include_router(access.router, prefix=settings.API_V1_STR)
app.include_router(doctor.router, prefix=settings.API_V1_STR)
app.include_router(audit.router, prefix=settings.API_V1_STR)

_FRONTEND_DIST = os.path.abspath(
    os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "frontend", "dist")
)
_ASSETS_DIR = os.path.join(_FRONTEND_DIST, "assets")
if os.path.isdir(_ASSETS_DIR):
    app.mount("/assets", StaticFiles(directory=_ASSETS_DIR), name="assets")


@app.get("/health")
def health_check():
    return {"status": "healthy", "service": "medikiosk-backend"}


@app.get("/")
def root(request: Request):
    index_file = os.path.join(_FRONTEND_DIST, "index.html")
    if os.path.isfile(index_file) and "text/html" in request.headers.get("accept", ""):
        return FileResponse(index_file)
    return {
        "name": "MEDIKIOSK API",
        "version": settings.VERSION,
        "status": "ONLINE",
        "description": "AI-Assisted Adaptive Clinical History & Medical Timeline Platform (Allopathy & AYUSH)",
        "docs": "/docs"
    }


@app.get("/{full_path:path}")
def spa_fallback(full_path: str):
    if full_path.startswith("api/") or full_path == "api":
        raise HTTPException(status_code=404, detail="Not Found")
    candidate = os.path.abspath(os.path.join(_FRONTEND_DIST, full_path))
    if candidate.startswith(_FRONTEND_DIST + os.sep) and os.path.isfile(candidate):
        return FileResponse(candidate)
    index_file = os.path.join(_FRONTEND_DIST, "index.html")
    if os.path.isfile(index_file):
        return FileResponse(index_file)
    raise HTTPException(status_code=404, detail="Not Found")
