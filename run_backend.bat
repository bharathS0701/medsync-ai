@echo off
echo Starting MedSync FastAPI Backend on http://127.0.0.1:8000 ...
cd /d "%~dp0backend"
py -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
pause
