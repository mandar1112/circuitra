from __future__ import annotations

from fastapi import APIRouter

from ..config import BACKEND_DIR, settings
from ..services.ai import ai_service
from ..services.catalogue import catalogue
from ..services.toolchain import status as toolchain_status

router = APIRouter()


@router.get("/api/health", tags=["system"])
def health() -> dict:
    return {
        "ok": True,
        "status": "ok",
        "service": "Circuitra Backend",
        "version": "0.1.0",
        "environment": settings.environment,
        "dataDirectory": str(settings.data_dir),
    }


@router.get("/api/system/status", tags=["system"])
def system_status() -> dict:
    return {
        "service": {"name": "Circuitra Backend", "version": "0.1.0"},
        "dataDirectory": str(settings.data_dir),
        "catalogue": catalogue.status(),
        "ai": ai_service.status_config(),
        "toolchains": toolchain_status(),
    }


@router.get("/api/catalogue/status", tags=["components"])
def catalogue_status() -> dict:
    return catalogue.status()


@router.get("/api/simulation/status", tags=["simulation"])
def simulation_status() -> dict:
    return {
        "configured": False,
        "engine": None,
        "available": False,
        "message": "No executable simulation engine is connected. The current Wokwi Elements integration supplies 2D component visuals and pin-coordinate metadata; it does not execute circuits. Circuitra will not return simulated readings until an actual simulation engine is connected.",
    }
