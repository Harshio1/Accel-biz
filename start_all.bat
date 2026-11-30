@echo off
title Accel Biz - Local Server (keep open)
cd /d "%~dp0"
echo ========================================================
echo Starting Accel Biz Local Environment
echo ========================================================
echo 1. Launching Backend API on http://localhost:8000 ...
start "Accel Biz Backend" /min cmd /k "cd /d %~dp0backend && .venv\Scripts\uvicorn.exe app.main:app --host 127.0.0.1 --port 8000"

echo 2. Opening App in Browser ...
start "" http://localhost:8080/

echo 3. Starting Frontend Web Server on http://localhost:8080 ...
echo Close this window to stop the frontend server.
echo.
python -m http.server 8080 --bind 127.0.0.1 || py -m http.server 8080 --bind 127.0.0.1
pause
