@echo off
cd /d "%~dp0"
where python >nul 2>&1
if errorlevel 1 (
  start "" "%~dp0index.html"
  exit /b
)
start "" "http://127.0.0.1:8765/"
python -m http.server 8765 --bind 127.0.0.1