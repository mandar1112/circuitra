# Circuitra Backend

Independent Python/FastAPI backend for Circuitra. The frontend is not required to install or run this service.

## Step 1: API foundation

This first milestone includes:

- FastAPI application and interactive API documentation
- central environment-based configuration
- `GET /` service information
- `GET /api/health` process health check
- smoke tests

A healthy response only confirms that the API is responding. It does **not** claim that the AI model, simulator, or hardware is ready.

## Requirements

- Python 3.11 or newer (Python 3.12 is recommended)
- Windows PowerShell, or another terminal of your choice

## Windows setup

Run these commands from this `backend` directory:

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements-dev.txt
Copy-Item .env.example .env
```

If PowerShell does not find Python 3.12, use an installed supported version, for example `py -3.13 -m venv .venv`.

## Start the API

```powershell
python -m app
```

Or use the helper script:

```powershell
.\run_backend.ps1
```

Open:

- API docs: <http://127.0.0.1:8000/docs>
- Health: <http://127.0.0.1:8000/api/health>

Expected health response:

```json
{
  "status": "ok",
  "service": "Circuitra Backend",
  "version": "0.1.0",
  "environment": "development"
}
```

## Run tests

From this directory:

```powershell
python -m pytest -q
```

## Suggested repository layout

Keep `backend/` alongside `frontend/` in the root of the Circuitra repository. Each side has its own dependencies and can be run independently.

```text
Circuitra/
├── frontend/
└── backend/
    ├── app/
    ├── tests/
    ├── .env.example
    ├── .gitignore
    ├── requirements.txt
    └── README.md
```

Do not commit `.env`, `.venv/`, generated databases, API keys, or model credentials.

## GitHub commit for this milestone

From the **repository root** (the folder containing `frontend/` and `backend/`):

```powershell
git status
git add backend
git commit -m "chore(backend): add FastAPI foundation"
git push
```

Review `git status` before committing to ensure no `.env`, virtual environment, or unrelated frontend changes are staged.
