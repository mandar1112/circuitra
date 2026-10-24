from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import settings
from .db import init_db
from .routers import agents, ai, components, core, hardware, projects


@asynccontextmanager
async def lifespan(_: FastAPI):
    settings.data_dir.mkdir(parents=True, exist_ok=True)
    settings.projects_dir.mkdir(parents=True, exist_ok=True)
    init_db()
    yield


app = FastAPI(
    title="Circuitra Backend",
    summary="Local engineering services for Circuitra's IoT circuit workspace.",
    description=(
        "Project storage, component catalogue, multi-agent component selection, AI circuit planning, firmware code generation, "
        "Arduino CLI compilation/upload, serial port discovery and read-only serial monitoring. "
        "Circuit plans are drafts; this service does not claim electrical validation or simulation."
    ),
    version="0.2.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization", "Accept"],
)

app.include_router(core.router)
app.include_router(projects.router)
app.include_router(components.router)
app.include_router(ai.router)
app.include_router(agents.router)
app.include_router(hardware.router)


@app.get("/", tags=["system"])
def root() -> dict:
    return {
        "service": "Circuitra Backend",
        "status": "running",
        "version": app.version,
        "docs": "/docs",
        "health": "/api/health"
    }
