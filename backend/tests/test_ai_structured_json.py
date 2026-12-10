from __future__ import annotations

import asyncio
from typing import Any

from backend.app.config import settings
from backend.app.services.ai import AIService


class FakeResponse:
    status_code = 200

    def raise_for_status(self) -> None:
        return None

    def json(self) -> dict[str, Any]:
        return {
            "message": {
                "content": (
                    '{"goal":"Build a parking assistant",'
                    '"boardPreference":"ESP32",'
                    '"requiredFunctions":["detect nearby vehicles"],'
                    '"componentHints":["distance sensor","alert"],'
                    '"optionalComponentHints":[],"constraints":[],"ambiguities":[],'
                    '"clarificationNeeded":false,"clarificationQuestion":null,'
                    '"clarificationOptions":[]}'
                )
            }
        }


class FakeClient:
    last_payload: dict[str, Any] | None = None

    def __init__(self, *args: Any, **kwargs: Any) -> None:
        pass

    async def __aenter__(self) -> "FakeClient":
        return self

    async def __aexit__(self, *args: Any) -> None:
        return None

    async def post(self, url: str, *, json: dict[str, Any], headers: dict[str, str]) -> FakeResponse:
        type(self).last_payload = json
        return FakeResponse()


def test_requirements_agent_uses_schema_constrained_ollama_json(monkeypatch) -> None:
    monkeypatch.setattr(settings, "ai_provider", "ollama")
    monkeypatch.setattr(settings, "ai_base_url", "http://127.0.0.1:11434")
    monkeypatch.setattr(settings, "ai_model", "test-model")
    monkeypatch.setattr(settings, "ai_timeout_seconds", 60.0)
    monkeypatch.setattr(settings, "ai_num_ctx", 4096)
    monkeypatch.setattr("app.services.ai.httpx.AsyncClient", FakeClient)

    system_prompt = "You are Circuitra's Requirements Analysis Agent. Return JSON."
    result = asyncio.run(AIService().generate_json(system_prompt, '{"userQuery":"Build a parking assistant"}'))

    assert result["clarificationNeeded"] is False
    assert FakeClient.last_payload is not None
    assert FakeClient.last_payload["format"]["type"] == "object"
    assert "clarificationOptions" in FakeClient.last_payload["format"]["properties"]
    assert FakeClient.last_payload["options"]["num_predict"] == 1024
    assert FakeClient.last_payload["think"] is False


def test_component_selection_schema_only_allows_catalogue_selection_fields() -> None:
    schema = AIService._schema_for_prompt("You are Circuitra's Component Selection Agent.")
    assert schema is not None
    assert set(schema["properties"]) == {"selectedComponents", "missingRequirements", "assumptions", "summary"}
    component_schema = schema["properties"]["selectedComponents"]["items"]
    assert set(component_schema["required"]) == {"componentId", "role", "required", "reason"}
