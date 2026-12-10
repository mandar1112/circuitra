from __future__ import annotations

import json

from fastapi.testclient import TestClient

from backend.app.config import settings
from backend.app.main import app


def test_health_and_catalogue(monkeypatch, tmp_path):
    monkeypatch.setattr(settings, "data_dir", tmp_path / "backend-data")
    with TestClient(app) as client:
        response = client.get("/api/health")
        assert response.status_code == 200
        assert response.json()["ok"] is True

        catalogue_status = client.get("/api/catalogue/status").json()
        assert catalogue_status["essentialsAvailable"] is True
        assert catalogue_status["essentialsCount"] >= 20

        search = client.get("/api/components", params={"q": "ESP32"})
        assert search.status_code == 200
        items = search.json()["items"]
        assert any(item["id"] == "board-esp32-devkit" for item in items)

        definition = client.get("/api/components/board-esp32-devkit")
        assert definition.status_code == 200
        assert any(pin["id"] == "GPIO23" for pin in definition.json()["pins"])


def test_project_lifecycle_and_code_files(monkeypatch, tmp_path):
    monkeypatch.setattr(settings, "data_dir", tmp_path / "backend-data")
    with TestClient(app) as client:
        created = client.post("/api/projects", json={"name": "Distance Monitor", "description": "Test project"})
        assert created.status_code == 201, created.text
        project = created.json()
        project_id = project["id"]
        assert project["boardId"] is None
        assert project["workspace"]["placedComponents"] == []
        assert project["files"] == []

        saved = client.put(f"/api/projects/{project_id}/files", json={"name": "main.ino", "language": "ino", "content": "void setup() {}\nvoid loop() {}\n"})
        assert saved.status_code == 200, saved.text
        assert saved.json()["name"] == "main.ino"

        workspace = {
            "editorMode": "2d", "activeTool": "code", "openTools": ["code"],
            "panelOpen": True, "panelMinimized": False, "selectedBoard": None,
            "placedComponents": [{"instanceId": "test-1", "componentId": "board-esp32-devkit", "x": 40, "y": 80, "rotation": 0, "properties": {}}],
            "wires": [], "selectedComponentId": None,
            "codeFiles": [saved.json()], "activeCodeFileId": saved.json()["id"],
        }
        response = client.put(f"/api/projects/{project_id}/workspace", json={"workspace": workspace})
        assert response.status_code == 200, response.text
        assert len(response.json()["workspace"]["placedComponents"]) == 1
        assert len(response.json()["files"]) == 1

        exported = client.get(f"/api/projects/{project_id}/export")
        assert exported.status_code == 200
        assert exported.headers["content-disposition"].endswith('"Distance_Monitor.circuitra"')
        payload = exported.json()
        assert payload["format"] == "circuitra-project"
        assert payload["workspace"]["codeFiles"][0]["name"] == "main.ino"

        listing = client.get("/api/projects").json()
        assert listing["total"] == 1
        assert listing["items"][0]["fileCount"] == 1

        deleted = client.delete(f"/api/projects/{project_id}")
        assert deleted.status_code == 200
        assert client.get(f"/api/projects/{project_id}").status_code == 404


def test_code_filename_validation(monkeypatch, tmp_path):
    monkeypatch.setattr(settings, "data_dir", tmp_path / "backend-data")
    with TestClient(app) as client:
        project = client.post("/api/projects", json={"name": "Safe Paths"}).json()
        bad = client.put(f"/api/projects/{project['id']}/files", json={"name": "../oops.ino", "content": "x"})
        assert bad.status_code == 422
        bad_ext = client.put(f"/api/projects/{project['id']}/files", json={"name": "malware.exe", "content": "x"})
        assert bad_ext.status_code == 422


def test_ai_stream_reports_missing_model_without_fake_plan(monkeypatch, tmp_path):
    monkeypatch.setattr(settings, "data_dir", tmp_path / "backend-data")
    monkeypatch.setattr(settings, "ai_model", "")
    with TestClient(app) as client:
        response = client.post("/api/ai/circuit-plan", json={"prompt": "Build an ESP32 distance monitor", "stream": True, "outputMode": "2d"})
        assert response.status_code == 200
        events = [json.loads(line) for line in response.text.splitlines() if line.strip()]
        assert any(event["type"] == "status" for event in events)
        errors = [event for event in events if event["type"] == "error"]
        assert errors
        assert "AI model is configured" in errors[-1]["message"] or "AI model" in errors[-1]["message"]
        assert not any(event["type"] == "component_selected" for event in events)


def test_ai_planner_uses_catalogue_ids_and_filters_invalid_pins(monkeypatch, tmp_path):
    import asyncio
    from app.services import agent

    monkeypatch.setattr(settings, "data_dir", tmp_path / "backend-data")

    async def fake_generate_json(system_prompt, user_prompt):
        return {
            "summary": "Use the ESP32 to read distance from the ultrasonic sensor.",
            "selectedComponents": [
                {"componentKey": "board", "componentId": "board-esp32-devkit", "reason": "Wi-Fi-capable controller", "placement": {"x": 120, "y": 90, "rotation": 0}},
                {"componentKey": "ultrasonic", "componentId": "sensor-hc-sr04", "reason": "Measures distance", "placement": {"x": 380, "y": 90, "rotation": 0}},
                {"componentKey": "fabricated", "componentId": "made-up-part", "reason": "Must be rejected"},
            ],
            "connections": [
                {"from": {"componentKey": "board", "pinId": "GPIO5"}, "to": {"componentKey": "ultrasonic", "pinId": "TRIG"}, "reason": "Trigger"},
                {"from": {"componentKey": "board", "pinId": "NOT_A_PIN"}, "to": {"componentKey": "ultrasonic", "pinId": "ECHO"}, "reason": "Invalid pin must be rejected"},
            ],
        }

    monkeypatch.setattr(agent.ai_service, "generate_json", fake_generate_json)
    plan = asyncio.run(agent.create_circuit_plan("Build an ESP32-based distance monitor"))
    ids = {item["componentId"] for item in plan["selectedComponents"]}
    assert ids == {"board-esp32-devkit", "sensor-hc-sr04"}
    assert len(plan["connections"]) == 1
    assert plan["connections"][0]["from"]["pinId"] == "GPIO5"
    assert "have not been validated" in plan["summary"]


def test_agentic_component_selection_api_uses_catalogue_candidates(monkeypatch, tmp_path):
    import json
    from app.services import ai as ai_module

    monkeypatch.setattr(settings, "data_dir", tmp_path / "backend-data")
    monkeypatch.setattr(settings, "ai_model", "test-model")
    calls = {"requirements": 0, "selection": 0}

    async def fake_generate_json(system_prompt, user_prompt):
        payload = json.loads(user_prompt)
        if "Requirements Analysis Agent" in system_prompt:
            calls["requirements"] += 1
            return {
                "goal": "Measure distance with an ESP32 ultrasonic sensor",
                "boardPreference": "ESP32",
                "requiredFunctions": ["measure distance"],
                "componentHints": ["ESP32", "ultrasonic sensor"],
                "optionalComponentHints": [],
                "constraints": [],
                "ambiguities": [],
            }
        calls["selection"] += 1
        available_ids = {item["id"] for item in payload["availableCandidates"]}
        assert "board-esp32-devkit" in available_ids
        assert "sensor-hc-sr04" in available_ids
        return {
            "selectedComponents": [
                {"componentId": "board-esp32-devkit", "role": "controller", "required": True, "reason": "Provides GPIO and wireless capability."},
                {"componentId": "sensor-hc-sr04", "role": "distance sensor", "required": True, "reason": "Measures distance using ultrasonic pulses."},
                {"componentId": "not-a-real-component", "role": "invented", "required": True, "reason": "Must be filtered."},
            ],
            "missingRequirements": [],
            "assumptions": [],
            "summary": "Draft shortlist for an ESP32 distance monitor.",
        }

    monkeypatch.setattr(ai_module.ai_service, "generate_json", fake_generate_json)
    with TestClient(app) as client:
        response = client.post("/api/agents/select-components", json={"query": "Build an ESP32-based distance monitor"})
    assert response.status_code == 200, response.text
    payload = response.json()
    ids = {item["componentId"] for item in payload["selectedComponents"]}
    assert ids == {"board-esp32-devkit", "sensor-hc-sr04"}
    assert calls == {"requirements": 1, "selection": 1}
    assert payload["quality"]["rejectedUnknownIdCount"] == 1
    assert payload["quality"]["accuracyTargetStatus"] == "not_yet_measured"
    assert [stage["agent"] for stage in payload["agentTrace"]][:3] == ["requirements_analysis", "catalogue_retrieval", "component_selection"]


def test_agent_status_discloses_accuracy_not_measured(monkeypatch, tmp_path):
    monkeypatch.setattr(settings, "data_dir", tmp_path / "backend-data")

    async def fake_models():
        return {"available": True, "provider": "ollama", "models": ["test-model"]}

    monkeypatch.setattr("app.routers.agents.ai_service.list_models", fake_models)
    monkeypatch.setattr(settings, "ai_model", "test-model")
    with TestClient(app) as client:
        payload = client.get("/api/agents/status").json()
    assert payload["accuracyTarget"] == 0.99
    assert payload["accuracyMeasured"] is False
    assert len(payload["pipeline"]) == 4


def test_seed_benchmark_expected_components_are_retrieved():
    from pathlib import Path
    from app.agents.orchestrator import retrieve_candidates

    root = Path(__file__).resolve().parents[1]
    dataset = json.loads((root / "data" / "evaluation" / "component_selection_cases.json").read_text(encoding="utf-8"))
    for case in dataset["cases"]:
        requirements = {
            "goal": case["query"], "boardPreference": None, "requiredFunctions": [],
            "componentHints": [], "optionalComponentHints": [], "constraints": [], "ambiguities": [],
        }
        candidate_ids = {item["id"] for item in retrieve_candidates(case["query"], requirements)}
        missing = set(case["expectedComponentIds"]) - candidate_ids
        assert not missing, f"{case['id']} could not retrieve expected IDs: {sorted(missing)}"


def test_component_selection_does_not_expose_user_component_count_limit():
    with TestClient(app) as client:
        response = client.post(
            "/api/agents/select-components",
            json={"query": "Build a basic ESP32 IoT sensor", "maxComponents": 5},
        )
    assert response.status_code == 422


def test_ambiguous_water_sensor_returns_goal_question_without_llm_call(monkeypatch, tmp_path):
    from app.services import ai as ai_module

    monkeypatch.setattr(settings, "data_dir", tmp_path / "backend-data")

    async def unexpected_llm_call(*args, **kwargs):
        raise AssertionError("A known blocking ambiguity should be resolved before calling the LLM.")

    monkeypatch.setattr(ai_module.ai_service, "generate_json", unexpected_llm_call)
    with TestClient(app) as client:
        response = client.post(
            "/api/agents/select-components",
            json={"query": "Build a water sensor system"},
        )

    assert response.status_code == 200, response.text
    payload = response.json()
    assert payload["status"] == "needs_clarification"
    assert payload["selectedComponents"] == []
    assert len(payload["clarification"]["options"]) >= 3
    assert "what should the water sensor system detect" in payload["clarification"]["question"].casefold()
    assert payload["quality"]["accuracyTargetStatus"] == "not_yet_measured"
    assert payload["agentTrace"][0]["agent"] == "ambiguity_detection"


def test_clarification_response_is_passed_to_orchestrator(monkeypatch):
    from app.routers import agents as agents_router

    captured = {}

    async def fake_select(query, board_id=None, max_components=12, clarification_response=None):
        captured["query"] = query
        captured["board_id"] = board_id
        captured["clarification_response"] = clarification_response
        return {"status": "draft", "userQuery": query, "selectedComponents": []}

    monkeypatch.setattr(agents_router, "select_components_from_query", fake_select)
    with TestClient(app) as client:
        response = client.post(
            "/api/agents/select-components",
            json={
                "query": "Build a water sensor system",
                "clarificationResponse": "water leakage or presence detection",
            },
        )

    assert response.status_code == 200, response.text
    assert captured == {
        "query": "Build a water sensor system",
        "board_id": None,
        "clarification_response": "water leakage or presence detection",
    }


def test_requirements_agent_clarification_requires_goal_options():
    from app.agents.orchestrator import _clarification_from_analysis

    result = _clarification_from_analysis({
        "clarificationNeeded": True,
        "clarificationQuestion": "What should the system detect?",
        "clarificationOptions": [
            {"id": "leak", "label": "Water leak", "description": "Detect a leak.", "value": "water leakage detection"},
            {"id": "level", "label": "Water level", "description": "Measure water level.", "value": "water level measurement"},
        ],
    })
    assert result is not None
    assert result["question"] == "What should the system detect?"
    assert [item["id"] for item in result["options"]] == ["leak", "level"]

    # A model response with no usable choices must not block the user's workflow.
    assert _clarification_from_analysis({
        "clarificationNeeded": True,
        "clarificationQuestion": "Which goal?",
        "clarificationOptions": [],
    }) is None


def test_requirements_agent_can_return_goal_level_clarification(monkeypatch, tmp_path):
    import json
    from app.services import ai as ai_module

    monkeypatch.setattr(settings, "data_dir", tmp_path / "backend-data")
    calls = {"requirements": 0, "selection": 0}

    async def fake_generate_json(system_prompt, user_prompt):
        if "Requirements Analysis Agent" in system_prompt:
            calls["requirements"] += 1
            return {
                "goal": "Build a smart home controller",
                "boardPreference": None,
                "requiredFunctions": [],
                "componentHints": [],
                "optionalComponentHints": [],
                "constraints": [],
                "ambiguities": ["The automation goal is unclear."],
                "clarificationNeeded": True,
                "clarificationQuestion": "What should the system control?",
                "clarificationOptions": [
                    {"id": "lights", "label": "Lights", "description": "Automate room lighting.", "value": "room lighting automation"},
                    {"id": "temperature", "label": "Temperature", "description": "Control heating or cooling.", "value": "temperature control"},
                ],
            }
        calls["selection"] += 1
        raise AssertionError("Selection must not run before a blocking ambiguity is resolved.")

    monkeypatch.setattr(ai_module.ai_service, "generate_json", fake_generate_json)
    with TestClient(app) as client:
        response = client.post("/api/agents/select-components", json={"query": "Build a smart home controller"})

    assert response.status_code == 200, response.text
    payload = response.json()
    assert payload["status"] == "needs_clarification"
    assert payload["clarification"]["question"] == "What should the system control?"
    assert payload["requirements"]["ambiguities"]
    assert calls == {"requirements": 1, "selection": 0}


def test_selection_guard_omits_unrequested_potentiometer(monkeypatch, tmp_path):
    import json
    from app.agents import orchestrator
    from app.services import ai as ai_module

    monkeypatch.setattr(settings, "data_dir", tmp_path / "backend-data")
    candidates = [
        {"id": "board-esp32-devkit", "name": "ESP32 DevKit", "category": "Boards", "library": "Circuitra Essentials", "description": "ESP32 board", "pins": [], "properties": []},
        {"id": "potentiometer", "name": "Potentiometer", "category": "Passive", "library": "Circuitra Essentials", "description": "Physical adjustment control", "pins": [], "properties": []},
    ]
    monkeypatch.setattr(orchestrator, "retrieve_candidates", lambda *args, **kwargs: candidates)

    async def fake_generate_json(system_prompt, user_prompt):
        if "Requirements Analysis Agent" in system_prompt:
            return {
                "goal": "Parking assistant with software threshold",
                "boardPreference": "ESP32",
                "requiredFunctions": ["detect nearby vehicle"],
                "componentHints": ["ESP32"],
                "optionalComponentHints": ["adjust threshold"],
                "constraints": ["threshold configured in software"],
                "ambiguities": [],
            }
        payload = json.loads(user_prompt)
        return {
            "selectedComponents": [
                {"componentId": item["id"], "role": "support", "required": True, "reason": "Mock catalogue selection."}
                for item in payload["availableCandidates"]
            ],
            "missingRequirements": [],
            "assumptions": [],
            "summary": "Draft test selection.",
        }

    monkeypatch.setattr(ai_module.ai_service, "generate_json", fake_generate_json)
    with TestClient(app) as client:
        response = client.post(
            "/api/agents/select-components",
            json={"query": "Build an ESP32 parking assistant with a software-configurable threshold"},
        )

    assert response.status_code == 200, response.text
    ids = {item["componentId"] for item in response.json()["selectedComponents"]}
    assert "board-esp32-devkit" in ids
    assert "potentiometer" not in ids


def test_generate_json_repairs_one_invalid_response(monkeypatch):
    import asyncio
    from app.services.ai import AIService

    service = AIService()
    responses = iter(["this is not json", '{"ok": true}'])
    async def fake_chat(*args, **kwargs):
        return next(responses)

    monkeypatch.setattr(service, "_chat", fake_chat)
    result = asyncio.run(service.generate_json("Return JSON", "test input"))
    assert result == {"ok": True}


def test_clarified_water_sensor_goal_reaches_component_selection(monkeypatch, tmp_path):
    import asyncio
    import json
    from app.agents import orchestrator
    from app.services import ai as ai_module

    monkeypatch.setattr(settings, "data_dir", tmp_path / "backend-data")
    candidates = [
        {"id": "board-esp32-devkit", "name": "ESP32 DevKit", "category": "Boards", "library": "Circuitra Essentials", "description": "ESP32 controller", "source": "Circuitra Essentials", "pins": [], "properties": [], "referencePrefix": "U"},
        {"id": "sensor-hc-sr04", "name": "HC-SR04 Ultrasonic Sensor", "category": "Sensors", "library": "Circuitra Essentials", "description": "Measures distance", "source": "Circuitra Essentials", "pins": [], "properties": [], "referencePrefix": "U"},
    ]
    monkeypatch.setattr(orchestrator, "retrieve_candidates", lambda *args, **kwargs: candidates)
    observed = {"requirements": False, "selection": False}

    async def fake_generate_json(system_prompt, user_prompt):
        payload = json.loads(user_prompt)
        if "Requirements Analysis Agent" in system_prompt:
            observed["requirements"] = True
            assert payload["clarificationResponse"] == "water leakage or presence detection"
            return {
                "goal": "Detect water leakage",
                "boardPreference": "ESP32",
                "requiredFunctions": ["detect water leakage"],
                "componentHints": ["water leak sensor"],
                "optionalComponentHints": [],
                "constraints": [],
                "ambiguities": [],
            }
        observed["selection"] = True
        assert payload["clarificationResponse"] == "water leakage or presence detection"
        return {
            "selectedComponents": [
                {"componentId": "board-esp32-devkit", "role": "controller", "required": True, "reason": "Controller for the requested smart sensor."},
                {"componentId": "sensor-hc-sr04", "role": "sensor", "required": True, "reason": "Mock candidate; purpose compatibility will need review."},
            ],
            "missingRequirements": ["A dedicated water-leak sensor is not present in this mock catalogue."],
            "assumptions": [],
            "summary": "Draft only.",
        }

    monkeypatch.setattr(ai_module.ai_service, "generate_json", fake_generate_json)
    result = asyncio.run(orchestrator.select_components_from_query(
        "Build a water sensor system",
        clarification_response="water leakage or presence detection",
    ))

    assert result["status"] == "needs_review"
    assert result["userQuery"] == "Build a water sensor system"
    assert result["missingRequirements"]
    assert observed == {"requirements": True, "selection": True}
