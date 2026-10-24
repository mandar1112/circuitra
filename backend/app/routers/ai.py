from __future__ import annotations

from typing import Any

from fastapi import APIRouter, HTTPException
from fastapi.responses import JSONResponse, StreamingResponse

from ..schemas import AIPlanRequest, CodeGenerationRequest
from ..services.ai import AIUnavailable, ai_service
from ..services.agent import create_circuit_plan, generate_firmware, stream_circuit_plan
from ..services.catalogue import CatalogueError

router = APIRouter(prefix="/api/ai", tags=["AI engineering"])


@router.get("/status")
async def ai_status() -> dict[str, Any]:
    models = await ai_service.list_models()
    config = ai_service.status_config()
    available = models.get("models", [])
    configured = config.get("model")
    model_installed = bool(configured) and any(
        configured == item
        or (":" not in configured and isinstance(item, str) and item.startswith(configured + ":"))
        for item in available
    )
    ready = bool(config.get("readyToCall") and models.get("available", False) and model_installed)
    return {
        **config,
        "readyToCall": ready,
        "modelInstalled": model_installed,
        "providerAvailable": models.get("available", False),
        "availableModels": available,
        "providerError": models.get("error"),
    }


@router.get("/models")
async def ai_models() -> dict[str, Any]:
    return await ai_service.list_models()


@router.post("/circuit-plan")
async def circuit_plan(request: AIPlanRequest):
    if request.stream:
        return StreamingResponse(
            stream_circuit_plan(request.prompt, request.projectId),
            media_type="application/x-ndjson; charset=utf-8",
            headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
        )
    try:
        return await create_circuit_plan(request.prompt, request.projectId)
    except (AIUnavailable, CatalogueError) as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@router.post("/generate-code")
async def generate_code(request: CodeGenerationRequest) -> dict[str, Any]:
    try:
        return await generate_firmware(request.prompt, request.boardId, request.framework, request.circuit, request.existingFiles)
    except (AIUnavailable, CatalogueError) as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
