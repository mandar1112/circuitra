@echo off
setlocal
cd /d "%~dp0"
if not exist ".venv\Scripts\python.exe" (
  echo [Circuitra Backend] Virtual environment not found.
  echo Run: py -3.12 -m venv .venv ^& .\.venv\Scripts\Activate.ps1 ^& pip install -r requirements.txt
  pause
  exit /b 1
)
".venv\Scripts\python.exe" -m app
