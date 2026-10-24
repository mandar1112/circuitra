from __future__ import annotations

from typing import Any

from fastapi import APIRouter, HTTPException
from pydantic import Field, field_validator

from ..schemas import StrictRequest
from ..services.ai import AIUnavailable, ai_service
from ..agents.orchestrator import select_components_from_query

router = APIRouter(prefix="/api/agents", tags=["Agentic AI"])


class ComponentSelectionRequest(StrictRequest):
    query: str = Field(min_length=3, max_length=4000)
    board_id: str | None = Field(default=None, max_length=160)
    clarification_response: str | None = Field(default=None, max_length=300)

    @field_validator("query")
    @classmethod
    def clean_query(cls, value: str) -> str:
        value = value.strip()
        if len(value) < 3:
            raise ValueError("Describe the IoT project you want to build.")
        return value


@router.get("/status")
async def agent_status() -> dict[str, Any]:
    model_list = await ai_service.list_models()
    config = ai_service.status_config()
    installed_models = model_list.get("models", [])
    configured_model = config["model"]
    model_installed = bool(configured_model) and any(
        configured_model == installed
        or (":" not in configured_model and isinstance(installed, str) and installed.startswith(configured_model + ":"))
        for installed in installed_models
    )
    ready = config["readyToCall"] and model_list.get("available", False) and model_installed
    return {
        "service": "Circuitra Agentic AI",
        "readyToCall": ready,
        "provider": config["provider"],
        "model": config["model"],
        "configuredModel": config["modelConfigured"],
        "modelInstalled": model_installed,
        "installedModels": installed_models,
        "providerAvailable": model_list.get("available", False),
        "pipeline": [
            {"name": "requirements_analysis", "kind": "llm", "purpose": "Understand the natural-language request."},
            {"name": "catalogue_retrieval", "kind": "deterministic", "purpose": "Retrieve real component definitions and synonyms."},
            {"name": "component_selection", "kind": "llm", "purpose": "Select a minimal set from retrieved candidates."},
            {"name": "catalogue_validation", "kind": "deterministic", "purpose": "Reject any invented or un-retrieved component IDs."},
        ],
        "accuracyTarget": 0.99,
        "accuracyMeasured": False,
        "hint": None if ready else "Start the AI provider, install the configured model with ollama pull, and set AI_MODEL in backend/.env.",
    }


@router.post("/select-components")
async def select_components(request: ComponentSelectionRequest) -> dict[str, Any]:
    try:
        return await select_components_from_query(
            request.query,
            request.board_id,
            clarification_response=request.clarification_response,
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except AIUnavailable as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
