@echo off
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0setup_ai_model.ps1"
if errorlevel 1 pause
