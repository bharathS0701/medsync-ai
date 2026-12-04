@echo off
echo ======================================================================
echo           Starting MedSync Clinical Intake Platform
echo ======================================================================
echo.
echo Launching Backend (FastAPI on port 8000)...
start "MedSync Backend" cmd /k "%~dp0run_backend.bat"

echo Launching Frontend (React on port 5173)...
start "MedSync Frontend" cmd /k "%~dp0run_frontend.bat"

echo.
echo MedSync is now running!
echo Backend:  http://127.0.0.1:8000
echo Frontend: http://localhost:5173
echo.
echo Press any key to exit this launcher window...
pause > nul
