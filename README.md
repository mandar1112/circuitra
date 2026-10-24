# Circuitra

**An agentic AI-powered IoT engineering workspace for turning natural-language ideas into catalogue-grounded component plans, circuit layouts, and firmware workflows.**

Circuitra is a Windows desktop application built with React, TypeScript, Vite, Electron, and a Python/FastAPI backend. It brings a 2D circuit workspace, an IoT component catalogue, a firmware editor, and an AI-assisted engineering workflow into one application.

> **Project status:** Active development / academic project. Component selection and the desktop workspace have been demonstrated. The engineering output is a draft until relevant functional, electrical, wiring, build, and hardware checks have actually run. Circuitra does not claim that a component shortlist is proof of a safe or simulated circuit.

## Table of contents

- [Project goals](#project-goals)
- [Features](#features)
- [Architecture](#architecture)
- [AI agent workflow](#ai-agent-workflow)
- [Current capabilities and limitations](#current-capabilities-and-limitations)
- [Technology stack](#technology-stack)
- [Requirements](#requirements)
- [Quick start on Windows](#quick-start-on-windows)
- [Manual development setup](#manual-development-setup)
- [Configure local AI with Ollama](#configure-local-ai-with-ollama)
- [Configure an optional cloud AI provider](#configure-an-optional-cloud-ai-provider)
- [Component catalogue](#component-catalogue)
- [Backend API](#backend-api)
- [Arduino CLI and hardware](#arduino-cli-and-hardware)
- [Testing](#testing)
- [Build the desktop application](#build-the-desktop-application)
- [Repository structure](#repository-structure)
- [Security and privacy](#security-and-privacy)
- [Known limitations and roadmap](#known-limitations-and-roadmap)
- [Third-party notices](#third-party-notices)
- [Contributing](#contributing)

## Project goals

Circuitra aims to reduce the gap between describing an IoT idea and turning it into a structured engineering project. The user describes the outcome they want; Circuitra should infer the necessary functions, discover appropriate parts, explain its choices, and show what can and cannot be built with the available catalogue and tools.

The main goals are to:

1. Let users describe an IoT project in natural language without having to name every component.
2. Ground component selection in real catalogue definitions and stable component IDs.
3. Ask a concise clarifying question when the user's goal is materially ambiguous.
4. Separate AI suggestions from deterministic validation and actual tool execution.
5. Connect the component plan to a visual 2D circuit workspace.
6. Build toward firmware generation, compilation, hardware communication, and simulation through explicit backend services.
7. Measure selection quality with a repeatable evaluation set rather than claiming an unmeasured accuracy percentage.

## Features

### Desktop workspace

- Windows desktop shell powered by Electron.
- React, TypeScript, and Vite frontend.
- Interactive 2D circuit canvas with supported board/component models.
- Component browser backed by a local component library and supported Wokwi Elements visuals.
- Breadboard visuals and pin/jumper-wire interaction for supported models.
- Component properties panel for supported editable properties.
- Monaco-based firmware/code editor.
- Local project file open/save integration through Electron's preload bridge.

### AI-assisted component planning

- Local AI inference through Ollama, with an optional OpenAI-compatible provider.
- Natural-language requirements analysis.
- Catalogue retrieval using real component definitions and search/synonym logic.
- AI component selection restricted to retrieved candidate IDs.
- Deterministic validation that rejects invented or unretrieved component IDs.
- A clarification flow for ambiguous goals, such as distinguishing water-leak detection from water-level measurement or water-quality monitoring.
- Assumptions, missing requirements, warnings, and an agent execution trace in the selection response.

### Backend engineering services

- FastAPI HTTP API with OpenAPI docs.
- Local project persistence using SQLite and project data folders.
- Component catalogue search and lookup.
- AI-assisted circuit-plan and firmware-generation endpoints.
- Arduino CLI availability checks and build/upload orchestration for supported projects.
- Serial-port discovery and read-only serial monitor support.
- Explicit capability reporting when simulation is not configured.

### Functional validation in development

A targeted deterministic functional-capability validation layer is being developed alongside catalogue-ID validation. Its purpose is to check whether a component is known to support the role assigned to it, and to report missing required capabilities. For example, a DHT22 temperature/humidity sensor should not be accepted as a soil-moisture sensor, and a generic DC motor should not automatically be treated as a water pump.

This is a curated rule layer, not a complete electronics knowledge engine. Make sure the functional-validation module and its tests have been merged into your branch before expecting the `functionalValidation` result to be present in API responses.

## Architecture

```mermaid
flowchart TD
    U[User describes IoT goal] --> UI[React + TypeScript workspace]
    UI <--> API[Local FastAPI backend]
    API --> CL[Component catalogue]
    API --> ORCH[Agent orchestrator]
    ORCH --> RA[Requirements analysis]
    RA --> Q{Clarification needed?}
    Q -->|Yes| UI
    Q -->|No| RET[Deterministic catalogue retrieval]
    UI -->|Clarified goal| RA
    RET --> SEL[AI component selection]
    SEL --> IDV[Catalogue ID validation]
    IDV --> FV[Functional capability checks, where enabled]
    FV --> PLAN[Reviewed shortlist / draft plan]
    API --> TOOLS[Arduino CLI / serial tools]
    API --> SIM[Simulation adapter]
    API --> LLM[Ollama or optional cloud model]
    ORCH -. model requests .-> LLM
```

### Runtime responsibilities

- **Electron** owns the native desktop window and securely exposes only intentional native operations to the renderer.
- **React** renders the workspace and handles canvas interactions and UI state.
- **FastAPI** owns API requests, orchestration, catalogue access, project persistence, and tool execution.
- **The AI provider** interprets language and proposes structured selections; it is not treated as a source of verified component specifications.
- **Deterministic validators** check known constraints and reject results that fail their rules.
- **External tools** such as Arduino CLI and a future simulator must actually run before Circuitra reports their result.

## AI agent workflow

The current natural-language component-selection pipeline is a staged workflow. These are logical roles; they do not require a separate model or process for each stage.

1. **Requirements analysis (LLM):** converts the user description into a structured goal, functions, constraints, component hints, assumptions, and ambiguities.
2. **Catalogue retrieval (deterministic):** searches the active catalogue and supplies a bounded set of real candidate definitions.
3. **Component selection (LLM):** selects a minimal candidate set and provides reasons for the selections.
4. **Catalogue validation (deterministic):** validates selected IDs against the retrieved candidates and rejects unknown IDs.
5. **Functional capability validation (where merged/enabled):** checks selected parts against curated capability mappings and reports missing or mismatched functions.

The longer-term design targets ten specialized agent roles: orchestration, requirements, architecture, catalogue retrieval, component selection, circuit design, electrical validation, firmware generation, simulation/debugging, and BOM/documentation. Not all of these are implemented as complete independent agents. In particular, electrical-rule checking, circuit simulation, and full autonomous hardware verification remain separate engineering milestones.

### Accuracy claims

The project has a 99% accuracy goal for component selection, but this target is **not yet an empirical accuracy result**. A workflow heuristic or one successful example is not a calibrated probability. A credible accuracy claim requires a larger reviewed benchmark with representative prompts, expected component sets, held-out test cases, and reported precision/recall or exact-set results.

## Current capabilities and limitations

| Area | Current state |
|---|---|
| Windows desktop shell | Implemented; frontend and Electron production builds have completed in the development environment. |
| 2D component workspace | Implemented for the supported local component/model registry. |
| AI model connection | Local Ollama integration is configured and has been exercised with Qwen3.5 4B. |
| AI component selection | Working for tested prompts; recommendations are drafts and must be reviewed. |
| Clarification flow | Demonstrated for ambiguous project goals. |
| Catalogue ID validation | Implemented in the selection pipeline. |
| Functional capability validation | Targeted rules are available as a separate patch; merge and test it in the active branch before relying on the corresponding response field. |
| Electrical validation | Not a complete electrical-rule checker yet. |
| Circuit wiring | Visual wire editing exists; generated plans are not proof of correct or safe connectivity. |
| Circuit simulation | Not configured unless a real simulator is connected; 2D visual models do not simulate circuit behavior. |
| Firmware generation | AI-generated firmware is a draft and needs review. |
| Arduino build/upload | Backend supports Arduino CLI build/upload workflows when the CLI, board core, FQBN, and connected hardware are configured. |
| Hardware flashing | Must be explicitly requested and should only follow review of board, wiring, voltage, and current requirements. |
| 99% accuracy target | Not measured. |

## Technology stack

| Layer | Technology |
|---|---|
| Desktop shell | Electron |
| Frontend | React, TypeScript, Vite |
| Circuit visuals | `@wokwi/elements` plus Circuitra custom 2D models and metadata |
| Code editor | Monaco Editor via `@monaco-editor/react` |
| UI icons | `lucide-react` |
| Backend API | Python, FastAPI, Uvicorn, Pydantic settings |
| Local persistence | SQLite and local project directories |
| Local AI | Ollama; Qwen3.5 4B quantized is the currently tested model |
| Optional hosted AI | OpenAI or an OpenAI-compatible chat-completions API |
| Hardware build tooling | Arduino CLI and pySerial |
| Tests | pytest and FastAPI/httpx test clients |

## Requirements

For Windows development:

- Windows 10 or Windows 11.
- Python 3.12 recommended for the backend (Python 3.11+ may also work depending on dependencies).
- Node.js and npm compatible with the project's Vite/Electron dependencies. Node.js 22+ is recommended; use the version supported by your installed Vite version.
- Git.
- Ollama for local AI features; a compatible model must be downloaded separately.
- Arduino CLI only if you want to compile or upload Arduino firmware.

The local AI model is not bundled with Circuitra. Model memory use depends on quantization, context size, and how much work is offloaded to the GPU versus system memory.

## Quick start on Windows

If `run_circuitra.bat` is present in the repository root and dependencies have already been installed, double-click it or run it from PowerShell:

```powershell
.\run_circuitra.bat
```

The launcher checks for the Python virtual environment and frontend dependencies, starts/reuses the FastAPI backend and Vite server, then opens Electron. It also checks Ollama availability. Keep the spawned terminal windows open while Circuitra is running.

Expected local addresses:

- Frontend: `http://127.0.0.1:5173/`
- Backend health: `http://127.0.0.1:8000/api/health`
- Backend API documentation: `http://127.0.0.1:8000/docs`
- Ollama API: `http://127.0.0.1:11434/`

If the launcher is not present, use the manual setup below.

## Manual development setup

### 1. Backend

Open PowerShell in the repository root:

```powershell
cd backend
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install --upgrade pip
.\.venv\Scripts\python.exe -m pip install -r requirements.txt -r requirements-dev.txt
```

Create `.env` from the example only if it does not already exist:

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

Start the backend directly (this avoids PowerShell execution-policy issues with `.ps1` scripts):

```powershell
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

Leave this terminal running. Open `http://127.0.0.1:8000/docs` to inspect the available API routes.

### 2. Frontend and Electron

Open another PowerShell window:

```powershell
cd frontend
npm install
npm run dev
```

Open a third frontend terminal and start Electron's development shell:

```powershell
cd frontend
npm run electron:dev
```

The Vite server must remain running while the Electron development window uses it. Alternatively, build the web frontend and Electron entry point with:

```powershell
npm run build:desktop
```

## Configure local AI with Ollama

1. Install and start Ollama for Windows.
2. Pull a model supported by Ollama. The current tested configuration is:

   ```powershell
   ollama pull qwen3.5:4b-q4_K_M
   ollama list
   ```

3. In `backend/.env`, set the exact model name shown by `ollama list`:

   ```dotenv
   AI_PROVIDER=ollama
   AI_BASE_URL=http://127.0.0.1:11434
   AI_MODEL=qwen3.5:4b-q4_K_M
   AI_API_KEY=
   AI_TIMEOUT_SECONDS=120
   AI_NUM_CTX=4096
   ```

4. Verify Ollama is responding:

   ```powershell
   Invoke-RestMethod http://127.0.0.1:11434/api/version
   ```

5. Check Circuitra's AI readiness after the backend starts:

   ```powershell
   Invoke-RestMethod http://127.0.0.1:8000/api/agents/status | ConvertTo-Json -Depth 8
   ```

If Qwen3.5 is too slow on the current computer, test the smaller installed model (for example `qwen2.5:3b`) and compare both models on the same fixed evaluation prompts. Do not assume the larger model is always better; measure response time and selection quality for the Circuitra use cases.

## Configure an optional cloud AI provider

The backend also supports `openai` and `openai-compatible` provider settings. For the OpenAI API, configure `backend/.env` with your own enabled model and key:

```dotenv
AI_PROVIDER=openai
AI_BASE_URL=https://api.openai.com/v1
AI_MODEL=your-enabled-model-name
AI_API_KEY=your-secret-key
```

For another OpenAI-compatible provider, set `AI_PROVIDER=openai-compatible` and use that provider's documented API base URL. Provider/model availability and API request formats vary, so verify the model through `GET /api/ai/models` before relying on it.

**Never commit `.env`, API keys, or other credentials.** The frontend must not contain provider secrets. Cloud inference requires internet access and may incur provider charges.

## Component catalogue

Circuitra Essentials contains the current curated set of 32 component definitions, with stable IDs, pin metadata, and supported properties. The current selection service can run using Essentials even when the optional larger KiCad catalogue is not configured.

Useful endpoints:

- `GET /api/components?q=esp32` — search components.
- `GET /api/components/{component_id}` — retrieve a specific component definition.
- `GET /api/catalogue/status` — inspect catalogue availability and source counts.
- `GET /api/system/status` — inspect backend, catalogue, AI, and toolchain state.

### Optional KiCad catalogue

To use an imported KiCad catalogue, set `CIRCUITRA_CATALOGUE_PATH` in `backend/.env` to the folder containing `component-index.json` and its component definition files, then restart the backend. Follow the repository's component-ingestion documentation for generating/maintaining the index. A large catalogue does not automatically mean every imported part has a supported 2D canvas model; frontend model availability is managed separately.

### Component ID and capability rules

AI selections are restricted to actual candidates retrieved from the active catalogue. However, a valid ID alone does not prove functional suitability. Functional capability checks should rely on curated metadata, verified specifications, or deterministic rules. Do not treat a generic motor as a water pump or a DHT22 as a soil-moisture sensor unless the actual part specification supports that role.

## Backend API

The API documentation at `http://127.0.0.1:8000/docs` is the best source of the routes and schemas in the currently checked-out version. Common routes include:

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/health` | Backend liveness and version information |
| `GET` | `/api/system/status` | Catalogue, AI and toolchain status |
| `GET` | `/api/agents/status` | Agent pipeline and model readiness |
| `POST` | `/api/agents/select-components` | Natural-language, catalogue-grounded component selection |
| `GET` | `/api/catalogue/status` | Component catalogue status |
| `GET` | `/api/components` | Search the component catalogue |
| `GET` | `/api/components/{component_id}` | Retrieve a component definition |
| `GET` | `/api/ai/status` | AI service status |
| `GET` | `/api/ai/models` | List models available from the configured provider |
| `POST` | `/api/ai/circuit-plan` | AI circuit-plan contract used by the workspace |
| `POST` | `/api/ai/generate-code` | Generate a firmware draft |
| `GET` | `/api/simulation/status` | Report whether a real simulation engine is configured |
| `GET` / `POST` | `/api/projects` | List or create projects |
| `GET` / `PATCH` / `DELETE` | `/api/projects/{id}` | Read, update or delete a project |
| `PUT` | `/api/projects/{id}/workspace` | Persist circuit/workspace data |
| `GET` / `PUT` | `/api/projects/{id}/files` | Read or update firmware files |
| `POST` | `/api/projects/{id}/build` | Compile a project with Arduino CLI when configured |
| `POST` | `/api/projects/{id}/upload` | Compile and upload to a detected serial port when configured |
| `GET` | `/api/hardware/ports` | List detected serial ports |
| `WS` | `/api/hardware/serial/stream` | Read-only serial output stream |

### Component-selection request example

```json
{
  "query": "Build an automatic street light that turns on when it gets dark"
}
```

PowerShell example:

```powershell
$body = @{ query = 'Build an automatic street light that turns on when it gets dark' } | ConvertTo-Json
Invoke-RestMethod `
  -Uri 'http://127.0.0.1:8000/api/agents/select-components' `
  -Method Post `
  -ContentType 'application/json' `
  -Body $body `
  -TimeoutSec 180 | ConvertTo-Json -Depth 12
```

A selection response may include selected components, missing requirements, assumptions, warnings, a quality heuristic, and the agent trace. Read the response's `status` and warnings before treating it as usable. A draft shortlist does not imply that wiring, electronics, code, or simulation has been validated.

## Arduino CLI and hardware

Install Arduino CLI separately and ensure it is available to the backend. Install the appropriate board core and choose the correct fully qualified board name (FQBN). A compile or upload requires the corresponding board package and project firmware.

- `GET /api/toolchains/arduino` reports Arduino CLI availability.
- `GET /api/hardware/ports` reports ports currently detected by the operating system.
- `POST /api/projects/{id}/build` compiles a saved firmware project when its board/FQBN is configured.
- `POST /api/projects/{id}/upload` compiles first and then attempts upload to a detected port.
- `WS /api/hardware/serial/stream?port=COM3&baud_rate=115200` streams read-only serial output (replace `COM3` with an actual port).

Before powering or flashing real hardware, verify the exact board and sensor module, pinout, supply voltage, signal levels, load current, driver circuit, protection components, and wiring. A generated connection is not evidence that a circuit is safe.

## Testing

Run backend tests from the `backend` directory:

```powershell
.\.venv\Scripts\python.exe -m pytest -q
```

The suite includes API and agent-related regression tests available in the current checkout. Tests are designed to avoid requiring connected hardware or a live cloud API unless a particular integration test explicitly says otherwise. Keep AI-provider-dependent tests separate from deterministic catalogue/validation tests where possible.

To check whitespace and staged changes before a Git commit:

```powershell
git diff --check
git status --short
git diff --stat
```

### Measuring component-selection quality

Use the evaluation cases and evaluation script in `backend/data/evaluation/` and `backend/scripts/` if they are present in the current checkout. Expand the test set with independently reviewed expected selections, including vague requests, explicit exclusions, catalogue-missing components, conflicting requirements, and cases that require a clarifying question. Report exact-set accuracy, precision, recall, missing-capability rate, unknown-ID rate, and response time. Do not publish the 99% target as achieved unless a suitable held-out benchmark supports the claim.

## Build the desktop application

From `frontend`:

```powershell
npm install
npm run build:desktop
```

To build a Windows installer using Electron Builder:

```powershell
npm run dist:win
```

The build configuration targets a per-user NSIS installer in the `frontend/release/` directory. Packaging may require all referenced icon and license assets plus a supported Windows build environment. Run a clean install test on a machine that has not been used for development before distributing the installer.

## Repository structure

```text
Circuitra/
├── frontend/
│   ├── electron/                  # Electron main and preload scripts
│   ├── src/
│   │   ├── Pages/Workspace/       # Main workspace and AI/code panels
│   │   ├── components/circuit/    # Circuit canvas and component renderers
│   │   ├── data/componentLibrary.ts# Frontend component metadata
│   │   └── types/                 # Shared frontend types
│   ├── docs/                      # Component and 2D model docs
│   ├── licenses/                  # Third-party license texts
│   ├── package.json
│   └── vite.config.ts
├── backend/
│   ├── app/
│   │   ├── agents/                # Agent orchestration and validation
│   │   ├── routers/               # FastAPI routes
│   │   ├── services/              # AI, catalogue, projects, toolchain
│   │   ├── config.py
│   │   └── main.py
│   ├── data/                      # Essentials and evaluation data
│   ├── docs/                      # API and integration notes
│   ├── scripts/                   # Setup/evaluation utilities
│   ├── tests/
│   ├── .env.example
│   ├── requirements.txt
│   └── requirements-dev.txt
├── run_circuitra.bat              # Optional all-in-one Windows launcher
└── README.md
```

Some optional files or directories may not exist until their corresponding feature/patch has been merged. The code and API docs in the checked-out branch take precedence over this illustrative tree.

## Security and privacy

- The backend should bind to `127.0.0.1` for local desktop use. Do not expose it publicly without authentication, authorization, request controls, and a deployment security review.
- Keep Electron context isolation enabled and do not enable Node integration in the renderer.
- Keep `.env` files, API keys, tokens, and private hardware information out of Git.
- Local Ollama inference keeps prompts on the local machine except for any external service or tool you explicitly configure. Cloud AI sends requests to the selected provider and may incur charges.
- Treat AI-generated circuits and code as untrusted drafts. Review before building, uploading, or powering hardware.

## Known limitations and roadmap

The project is under active development. Areas for continued work include:

- Expand and verify the component catalogue and 2D model coverage.
- Improve clarification handling for short or ambiguous natural-language requests.
- Build a curated functional-capability schema for more component families.
- Add electrical-rule checking for pin compatibility, voltage levels, current limits, power budgets, polarity and required protection.
- Generate explicit, reviewable wiring plans tied to real component pins.
- Connect a real simulation engine and report simulation output only after it has run.
- Improve code-generation reliability and compile/test generated firmware before calling it verified.
- Add measured evaluation for component selection and document the results honestly.
- Coordinate additional specialized agent roles for circuit design, validation, code, simulation/debugging, and BOM/documentation.
- Package and verify a robust installer that starts and manages the local backend as part of desktop application lifecycle.

## Third-party notices

Circuitra uses third-party packages with their own licenses. Review `frontend/THIRD_PARTY_NOTICES.md` and `frontend/licenses/` before redistributing builds. Preserve the applicable notices for Wokwi Elements, Monaco Editor, React, Electron, and other bundled dependencies.

## Contributing

Contributions, bug reports, and documented test cases are welcome. For changes to component selection or validation, include regression tests demonstrating both valid selections and failure cases. For electrical capability mappings, record the source of component specifications and avoid adding a capability based on a component name alone.

Before submitting a change:

1. Run the relevant backend test suite.
2. Run `npm run build:desktop` in `frontend` for frontend/Electron changes.
3. Review `git diff --check` and `git status --short`.
4. Update this README if behavior, setup, API contracts, or limitations change.

---

Circuitra is an active engineering project. Features marked as draft, under development, or unconfigured must not be presented as completed verification or safety guarantees.
