
#!/usr/bin/env bash

set -Eeuo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_DIR="$ROOT_DIR/backend"
FRONTEND_DIR="$ROOT_DIR/frontend"

BACKEND_PID=""
FRONTEND_PID=""

cleanup() {
    echo ""
    echo "Stopping Circuitra services..."

    [[ -n "$FRONTEND_PID" ]] && kill "$FRONTEND_PID" 2>/dev/null || true
    [[ -n "$BACKEND_PID" ]] && kill "$BACKEND_PID" 2>/dev/null || true

    wait 2>/dev/null || true
    echo "Circuitra stopped."
}

trap cleanup EXIT INT TERM

echo "=================================="
echo "       Starting CIRCUITRA"
echo "=================================="

# Check required files
if [[ ! -f "$BACKEND_DIR/.venv/bin/activate" ]]; then
    echo "ERROR: Backend virtual environment not found."
    exit 1
fi

if [[ ! -f "$FRONTEND_DIR/package.json" ]]; then
    echo "ERROR: Frontend package.json not found."
    exit 1
fi

# Build Electron
echo "[1/4] Building Electron..."
cd "$FRONTEND_DIR"
npm run build:electron

# Start backend
echo "[2/4] Starting FastAPI backend..."
(
    cd "$BACKEND_DIR"
    source .venv/bin/activate
    exec python launcher.py
) &
BACKEND_PID=$!

# Start frontend
echo "[3/4] Starting Vite frontend..."
(
    cd "$FRONTEND_DIR"
    exec npm run dev -- --host 127.0.0.1
) &
FRONTEND_PID=$!

# Wait for Vite
echo "Waiting for frontend..."
for i in {1..40}; do
    if curl -fsS http://127.0.0.1:5173/ >/dev/null; then
        break
    fi

    if ! kill -0 "$FRONTEND_PID" 2>/dev/null; then
        echo "ERROR: Frontend process stopped unexpectedly."
        exit 1
    fi

    sleep 1
done

if ! curl -fsS http://127.0.0.1:5173/ >/dev/null; then
    echo "ERROR: Frontend did not start on port 5173."
    exit 1
fi

# Launch Electron
echo "[4/4] Launching Electron..."
cd "$FRONTEND_DIR"
VITE_DEV_SERVER_URL=http://127.0.0.1:5173 npm run electron
