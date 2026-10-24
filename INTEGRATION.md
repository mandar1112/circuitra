# Circuitra Goal-First AI Clarification Patch

This patch changes Circuitra's AI selection flow so the user describes the desired outcome instead of listing components.

## What's included

- Detects common blocking ambiguity such as `Build a water sensor system` before selecting any components.
- Returns `status: needs_clarification`, with outcome-based options for water leak/presence, water level, water quality, or water flow.
- The UI displays the question and options. Choosing an option sends it as `clarificationResponse` to the backend; the component-selection workflow then proceeds using the clarification.
- Allows the Requirements Analysis Agent to return its own clarification question/options for other materially ambiguous goals.
- Adds one constrained JSON repair attempt for non-JSON model output.
- Makes Ollama JSON tasks concise (`think: false`, context capped at 4096, and 512 generated tokens per response).
- Tightens the selection instructions and removes an unrequested physical potentiometer from the result when the user hasn't asked for manual/physical threshold adjustment.
- Adds regression tests for deterministic and LLM-driven clarification, clarified workflow handoff, JSON repair, and potentiometer scope control.

## Apply safely

1. From the Circuitra repository root, run `git status --short`. Back up or commit any work you want to preserve.
2. Extract this ZIP into the repository root, preserving the included `backend/` and `frontend/` paths. The patch does not contain `.env`, `.venv`, `node_modules`, package manifests, the component catalogue, or project data.
3. In a PowerShell terminal, run the backend tests:

   ```powershell
   cd "D:\College Work\Final Year\Project\Code\Circuitra\backend"
   .\.venv\Scripts\python.exe -m pytest -q
   ```

   The patch's `tests/test_api.py` suite was verified with **16 passed** in isolation. If the existing `tests/test_health.py` foundation tests are still present, they also run.

4. Start the backend in a terminal (this direct command avoids PowerShell's unsigned-script restriction):

   ```powershell
   .\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
   ```

5. In a second terminal, start or rebuild the frontend:

   ```powershell
   cd "D:\College Work\Final Year\Project\Code\Circuitra\frontend"
   npm run build:desktop
   npm run dev
   ```

   To open the Electron development window, keep Vite running and run `npm run electron` from a third terminal if that's the script configured by your current `package.json`.

## Test the intended behavior

### Initial ambiguous goal

```powershell
$body = @{ query = "Build a water sensor system" } | ConvertTo-Json
Invoke-RestMethod -Uri "http://127.0.0.1:8000/api/agents/select-components" -Method Post -ContentType "application/json" -Body $body | ConvertTo-Json -Depth 8
```

Expected: `status` is `needs_clarification`, `selectedComponents` is empty, and `clarification.options` offers goal-level options. No parts should be selected until the user specifies what the system should do.

### Continue after choosing an option

The UI sends the chosen goal in `clarificationResponse`. The backend combines that with the original user request before requirement analysis, catalogue retrieval, and component selection. It does not ask the user to choose part names.

## Scope and limitations

The patch provides goal clarification and catalogue-grounded selection. It does not complete circuit wiring, validate all electrical limits, run simulation, or demonstrate the 99% accuracy target. Selection and clarification must still be evaluated on a representative benchmark. If a clarified goal requires a component that is absent from the active catalogue, the system should report the gap rather than invent a component ID.
