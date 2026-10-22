@echo off
if not exist ".venv\Scripts\python.exe" (
  echo Virtual environment not found. Create it first with: py -3.12 -m venv .venv
  exit /b 1
)
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
