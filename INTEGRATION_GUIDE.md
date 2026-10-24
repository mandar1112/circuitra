# Integration guide

1. In the Circuitra repository root, review `git status --short` and back up any local changes.
2. Merge this patch's `backend/` folder into your repository. Replace `backend/app/agents/orchestrator.py` and add the new functional validation module and test file.
3. Run `cd backend` and `..\.venv\Scripts\python.exe -m pytest -q` (or `\.venv\Scripts\python.exe -m pytest -q` when already in `backend`).
4. Restart FastAPI. Re-run `Build an automatic plant watering system` and choose the simple threshold-based option if asked.
5. Verify the response marks the design incomplete, rejects DHT22 as a soil-moisture sensor, and reports that the required soil-moisture sensor and water pump/valve are missing from the active catalogue.
6. Review `git diff --check` before committing.

Do not claim electrical validation or simulation from this patch: it validates selected-part function against known capabilities and reports missing core functions.
