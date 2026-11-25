@echo off
title Accel Biz - local server (keep this window open)
cd /d "%~dp0"
echo Starting Accel Biz at http://localhost:8080/
echo Keep this window open while you use the app. Close it to stop.
echo.
start "" http://localhost:8080/
python -m http.server 8080 || py -m http.server 8080
pause
