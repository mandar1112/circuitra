@echo off
setlocal EnableExtensions
title Circuitra Launcher

for %%I in ("%~dp0.") do set "PROJECT_ROOT=%%~fI"
set "BACKEND_DIR=%PROJECT_ROOT%\backend"
set "FRONTEND_DIR=%PROJECT_ROOT%\frontend"
set "PYTHON=%BACKEND_DIR%\.venv\Scripts\python.exe"

 echo.
 echo ==========================================
 echo          Circuitra Launcher
 echo ==========================================
 echo Project: %PROJECT_ROOT%
 echo.

if not exist "%PYTHON%" (
    echo [ERROR] Backend virtual environment was not found:
    echo         %PYTHON%
    echo Create it in the backend folder and install requirements first.
    echo Example: py -3.12 -m venv .venv
    echo          .venv\Scripts\python.exe -m pip install -r requirements.txt -r requirements-dev.txt
    pause
    exit /b 1
)

if not exist "%FRONTEND_DIR%\package.json" (
    echo [ERROR] Frontend package.json was not found:
    echo         %FRONTEND_DIR%\package.json
    echo Place this BAT file in the Circuitra project root.
    pause
    exit /b 1
)

if not exist "%FRONTEND_DIR%\node_modules\vite\bin\vite.js" (
    echo [ERROR] Frontend dependencies are missing.
    echo Run the following once in the frontend folder:
    echo     npm install
    pause
    exit /b 1
)

if not exist "%FRONTEND_DIR%\node_modules\electron\cli.js" (
    echo [ERROR] Electron dependency was not found in frontend\node_modules.
    echo Run npm install in the frontend folder, then try again.
    pause
    exit /b 1
)

rem Ollama is optional for launching the interface, but required for local AI selection.
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "try { Invoke-RestMethod -Uri 'http://127.0.0.1:11434/api/version' -TimeoutSec 2 | Out-Null; exit 0 } catch { exit 1 }" >nul 2>&1
if errorlevel 1 (
    echo [WARNING] Ollama API is not responding at 127.0.0.1:11434.
    echo           Circuitra can start, but local AI features may not work until Ollama is running.
    echo.
) else (
    echo [OK] Ollama API is responding.
)

rem Reuse an already-running Circuitra backend if its health endpoint responds.
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "try { $r = Invoke-RestMethod -Uri 'http://127.0.0.1:8000/api/health' -TimeoutSec 2; if ($r) { exit 0 } else { exit 1 } } catch { exit 1 }" >nul 2>&1
if errorlevel 1 (
    echo [START] Starting FastAPI backend...
    start "Circuitra Backend" /D "%BACKEND_DIR%" cmd.exe /k ""%PYTHON%" -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload"
) else (
    echo [OK] Backend already responds at http://127.0.0.1:8000.
)

echo [WAIT] Waiting for backend health endpoint...
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "$url='http://127.0.0.1:8000/api/health'; for ($i=0; $i -lt 50; $i++) { try { $r = Invoke-RestMethod -Uri $url -TimeoutSec 2; if ($r) { exit 0 } } catch {}; Start-Sleep -Seconds 1 }; exit 1"
if errorlevel 1 (
    echo [ERROR] Backend did not become ready within 50 seconds.
    echo Check the Circuitra Backend window for the Python/Uvicorn error.
    pause
    exit /b 1
)
echo [OK] Backend is ready.
echo.

rem Reuse a Vite server on the expected port, otherwise launch one.
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "try { $r = Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:5173/' -TimeoutSec 2; if ($r.StatusCode -eq 200) { exit 0 } else { exit 1 } } catch { exit 1 }" >nul 2>&1
if errorlevel 1 (
    echo [START] Starting Vite frontend...
    start "Circuitra Frontend - Vite" /D "%FRONTEND_DIR%" cmd.exe /k "npm run dev -- --host 127.0.0.1"
) else (
    echo [OK] Frontend already responds at http://127.0.0.1:5173/.
)

echo [WAIT] Waiting for frontend...
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "$url='http://127.0.0.1:5173/'; for ($i=0; $i -lt 50; $i++) { try { $r = Invoke-WebRequest -UseBasicParsing -Uri $url -TimeoutSec 2; if ($r.StatusCode -eq 200) { exit 0 } } catch {}; Start-Sleep -Seconds 1 }; exit 1"
if errorlevel 1 (
    echo [ERROR] Vite did not become ready within 50 seconds.
    echo Check the Circuitra Frontend - Vite window for errors.
    pause
    exit /b 1
)
echo [OK] Frontend is ready.
echo.

if not exist "%FRONTEND_DIR%\node_modules\electron-builder" (
    rem Not required to run the desktop app; only used when packaging an installer.
    echo [INFO] electron-builder is not installed; desktop development can still run.
)
echo [START] Building Electron entry point and opening Circuitra desktop...
start "Circuitra Desktop" /D "%FRONTEND_DIR%" cmd.exe /k "npm run electron:dev"

echo.
echo ==========================================
echo Circuitra startup commands were launched.
echo Backend:  http://127.0.0.1:8000/api/health
echo API docs: http://127.0.0.1:8000/docs
echo Frontend: http://127.0.0.1:5173/
echo ==========================================
echo.
echo Keep the Backend, Vite, and Desktop windows open while using Circuitra.
echo If the desktop window does not open, check the Circuitra Desktop window for errors.
pause
exit /b 0
