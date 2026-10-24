# Circuitra Backend — Agentic AI MVP 0.2.0

Python/FastAPI services for the current Circuitra React + Vite + Electron workspace. This backend is intended to live beside the frontend in the Circuitra repository.

## What works in this foundation

- **Project persistence:** create, list, update and delete projects; save workspace/circuit JSON; add/update/delete firmware files; import/export `.circuitra` bundles. Data persists locally in SQLite and each project has a readable on-disk folder.
- **Component registry:** searches the exact 32 Circuitra Essentials definitions from the current frontend, plus an optional real KiCad catalogue. Component IDs and pins are taken from the source definitions/catalogue; the planner is not allowed to invent IDs.
- **AI circuit planning:** implements the frontend contract at `POST /api/ai/circuit-plan`, returning NDJSON progress events. It supports Ollama locally and OpenAI-compatible chat APIs. Plans are drafts; pin IDs are checked against definitions, but that is not electrical-rule validation.
- **Firmware generation:** `POST /api/ai/generate-code` uses the same configured model and returns source code plus a review warning.
- **Arduino CLI:** checks toolchain presence and runs a real CLI compile for a project with an `.ino` file and a selected FQBN. Upload compiles first, then uploads only to a serial port that is currently detected.
- **Hardware:** serial port discovery and a read-only WebSocket serial monitor.
- **Explicit capability reporting:** simulation reports unconfigured until a real circuit simulator is connected. Wokwi Elements are presentation/interaction components, not a simulator.

The new natural-language component-selection endpoint runs a multi-agent pipeline. Its maximum output size is a backend safety limit, not a user-provided maxComponents parameter. AI selection candidates are limited to Essentials components currently renderable in the React workspace; unsupported imported KiCad symbols and the generic connector are excluded until a matching canvas renderer exists. The current milestone still does not perform electrical-rule checking or execute circuit simulation. It does not claim these actions have happened.

## Place it in the repository

Recommended layout:

```text
agentic-iot-platform/
├── frontend/                  # Current React/Vite/Electron source
└── backend/                   # This folder
```

Extract this ZIP as `backend/`. The component resolver will look for a full KiCad catalogue in nearby `tools/component-ingestion/output-catalogue-kicad9-v2/components` and the frontend's bundled `public/components/kicad` directory. Circuitra Essentials works even without the KiCad import catalogue.

## Windows setup

Open PowerShell in the `backend` folder:

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
Copy-Item .env.example .env
```

Python 3.11 or 3.12 is recommended. The backend itself uses standard SQLite, so there is no database server to install for this local-desktop MVP. The DB defaults to `%LOCALAPPDATA%\Circuitra\backend\circuitra.sqlite3` on Windows. Set `CIRCUITRA_DATA_DIR` in `.env` to use a different directory.

Start the API:

```powershell
python -m app
```

Open `http://127.0.0.1:8000/docs` to inspect and call the endpoints. Health check: `http://127.0.0.1:8000/api/health`.

Or use `run_backend.bat` after creating `.venv` and installing requirements.

## Connect the current frontend

The current frontend's AI Engineering panel already requests `/api/ai/circuit-plan`. During Vite development, its existing proxy defaults to `http://127.0.0.1:8000`, so start the backend and frontend in separate terminals:

```powershell
# Terminal 1: backend folder
.\.venv\Scripts\Activate.ps1
python -m app

# Terminal 2: frontend folder
npm run dev
```

For the Electron development shell, use the existing `npm run electron:dev` after Vite is running. The Home project list and existing Electron `.circuitra` save/open flow are not switched over to the new project API yet; the API endpoints are ready, and the next frontend integration step is to connect those UI actions without breaking local-file import/export.

For a packaged Electron build, set `VITE_CIRCUITRA_API_URL=http://127.0.0.1:8000` in the frontend environment before building so the AI panel has a backend origin. The packaged desktop app and backend must both be running. The backend binds to localhost by default and should not be exposed to the public internet.

## Configure AI

The backend never assumes a model is installed. Start Ollama or configure an OpenAI-compatible provider, then visit `GET /api/ai/models` to see models the provider reports.

For local Ollama, edit `.env`:

```dotenv
AI_PROVIDER=ollama
AI_BASE_URL=http://127.0.0.1:11434
AI_MODEL=your-installed-model-name
```

Use the exact model name returned by `/api/ai/models`. If the model is missing or Ollama is stopped, the UI receives a clear error event instead of fabricated component selections.

For the OpenAI API:

```dotenv
AI_PROVIDER=openai
AI_BASE_URL=https://api.openai.com/v1
AI_MODEL=your-enabled-model-name
AI_API_KEY=your-api-key
```

Do not commit `.env` or API keys. `openai-compatible` can be used for providers that implement the OpenAI chat-completions format; set `AI_BASE_URL` to that provider's API base.

## Components and catalogue

- `GET /api/components?q=esp32` searches Circuitra Essentials and any available imported KiCad definitions.
- `GET /api/components/{component_id}` fetches a component's full definition.
- `GET /api/catalogue/status` reports the exact source and count of available definitions.

For the complete imported catalogue, set `CIRCUITRA_CATALOGUE_PATH` to the directory containing `component-index.json` and the component JSON files, then restart the backend. The backend also recognises the raw JSON subset at `frontend/public/components/kicad` when available. The subset is not the complete 21k-part catalogue.

Circuitra Essentials uses the frontend's existing IDs such as `board-esp32-devkit` and `sensor-hc-sr04`. The current workspace resolves these IDs from its own component library when applying AI plans. Imported KiCad IDs such as `kicad:Device:R` are only usable if their data is available to the frontend's Electron catalogue resolver too.

## Arduino CLI and hardware

Install Arduino CLI and make sure `arduino-cli` is on `PATH`. Then ensure the board's core is installed and select an exact FQBN in the project, e.g. `arduino:avr:uno` only when that is the actual intended board/core. The backend doesn't silently set a board.

- `GET /api/toolchains/arduino`: checks Arduino CLI.
- `GET /api/hardware/ports`: lists detected serial ports.
- `POST /api/projects/{id}/build`: compiles saved `.ino` firmware.
- `POST /api/projects/{id}/upload`: compiles and then uploads to a currently detected port.
- `WS /api/hardware/serial/stream?port=COM3&baud_rate=115200`: read-only serial output (replace the port with a currently detected one).

Example project build body (FQBN may also be saved on the project):

```json
{"fqbn":"arduino:avr:uno"}
```

The upload body requires the detected port:

```json
{"fqbn":"arduino:avr:uno","port":"COM3","baud_rate":115200}
```

Always verify the selected board, sensor/module variant, voltage, current limits and wiring before flashing or powering real hardware. An AI-proposed wire is not proof that an electrical connection is safe.

## Core endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/health` | Service liveness |
| GET | `/api/agents/status` | Agent pipeline and model readiness |
| POST | `/api/agents/select-components` | Natural-language component selection through agents |
| GET | `/api/system/status` | Catalogue, AI and toolchain readiness |
| GET/POST | `/api/projects` | List/create local projects |
| GET/PATCH/DELETE | `/api/projects/{id}` | Read/update/delete a project |
| PUT | `/api/projects/{id}/workspace` | Persist the whole workspace/circuit model |
| GET/PUT | `/api/projects/{id}/files` | List/upsert code files |
| DELETE | `/api/projects/{id}/files/{filename}` | Delete a code file |
| GET | `/api/projects/{id}/export` | Export a `.circuitra` compatible JSON bundle |
| POST | `/api/projects/import` | Import a `.circuitra` compatible bundle |
| GET | `/api/components` | Search definitions |
| POST | `/api/ai/circuit-plan` | AI plan contract used by current UI |
| POST | `/api/ai/generate-code` | AI firmware draft |
| GET | `/api/ai/status`, `/api/ai/models` | Provider/model readiness |
| POST | `/api/projects/{id}/build` | Real Arduino CLI compilation |
| POST | `/api/projects/{id}/upload` | Compile then upload to a detected port |
| GET | `/api/simulation/status` | Reports simulator readiness accurately |

## Tests

```powershell
.\.venv\Scripts\Activate.ps1
pip install pytest
pytest -q
```

Tests do not need an AI key, active serial device, Arduino CLI or online services.

---

# Agentic AI: Natural-Language Component Selection (MVP 0.2)

The backend and frontend remain independent. This AI layer exposes a standalone API; it does not import or require the React/Electron application.

## Recommended local model

Start with **`qwen3.5:4b-q4_K_M` through Ollama** as the quality/performance compromise for local natural-language understanding and structured JSON selection. Its quantized model files are roughly 3.3 GB, so a 4 GB GPU can be tight once runtime memory and context are added; Ollama may offload layers to system RAM. The setup script uses an 8k context by default. If performance or memory is poor, try `qwen3.5:2b-q4_K_M`; if you have access to a stronger remote OpenAI-compatible model, configure that provider instead. The model is not expected to know the parts catalogue from memory: the backend retrieves catalogue candidates first.

After completing the Python environment setup above, install/configure the model and start the backend with PowerShell (Windows):

```powershell
.\setup_ai_model.ps1
.\run_backend.ps1
```

The setup script requires Ollama installed and running. It pulls the recommended model and configures `AI_MODEL` in `.env`. Manual alternative:

```powershell
ollama pull qwen3.5:4b-q4_K_M
```

Then set `AI_MODEL=qwen3.5:4b-q4_K_M` in `.env`.

## Component-selection agent pipeline

```text
Natural-language query
        |
        v
Requirements Analysis Agent (LLM, structured JSON)
        |
        v
Catalogue Retrieval Agent (deterministic multi-query + IoT synonyms)
        |
        v
Component Selection Agent (LLM restricted to retrieved IDs)
        |
        v
Catalogue Validation Agent (deterministic allow-list, duplicate and schema checks)
        |
        v
Reviewed component shortlist + omissions, assumptions and warnings
```

The initial version intentionally selects components only. It does not pretend that component selection proves circuit safety, pin compatibility, firmware compilation, or simulation. Any component ID not in the retrieved catalogue candidate set is rejected.

## Agent API

- `GET /api/agents/status` — model/provider readiness, pipeline stages, and accuracy measurement status.
- `POST /api/agents/select-components` — accepts natural-language requirements and returns selected catalogue components, missing requirements, assumptions, warnings, quality heuristic and agent trace.

Example request:

```json
{
  "query": "Build a smart parking assistant using an ESP32, ultrasonic distance sensor, warning buzzer and LED"
}
```

Example PowerShell request:

```powershell
$body = @{
  query = 'Build a smart parking assistant using an ESP32, ultrasonic distance sensor, warning buzzer and LED'
} | ConvertTo-Json
Invoke-RestMethod -Uri 'http://127.0.0.1:8000/api/agents/select-components' -Method Post -ContentType 'application/json' -Body $body
```

## Measuring the 99% target

The API deliberately reports `accuracyTargetStatus: not_yet_measured`. The `pipelineConfidenceHeuristic` is a workflow-quality signal, **not** an empirical accuracy percentage or calibrated probability.

Run the starter regression set against a running backend:

```powershell
python scripts/evaluate_component_selection.py
```

The evaluator reports component precision/recall/F1 and exact-set accuracy. The included cases are only a small smoke/regression set and cannot substantiate a 99% claim. Before making that claim, expand the dataset with a large, representative set of natural-language prompts; independently review the expected component IDs; split tuning and held-out test examples; report results, confidence intervals, and unknown/missing-component rates.

## Keep backend independent

No frontend files are required for the agent API. API docs are available at `http://127.0.0.1:8000/docs`. The current `/api/ai/circuit-plan` route remains intact for existing frontend compatibility while `/api/agents/select-components` can be developed and evaluated separately.
