"""FastAPI application entry point for Circuitra."""

from fastapi import FastAPI

from app.config import get_settings
from app.routers.health import router as health_router

settings = get_settings()

app = FastAPI(
    title=settings.service_name,
    version=settings.version,
    description=(
        "Backend services for Circuitra, an AI-assisted IoT engineering platform. "
        "The backend is developed independently from the frontend."
    ),
    docs_url="/docs",
    redoc_url="/redoc",
)

app.include_router(health_router, prefix=settings.api_prefix)


@app.get("/", tags=["service"], summary="API welcome")
def root() -> dict[str, str]:
    """Provide a small service landing response."""
    return {
        "service": settings.service_name,
        "status": "running",
        "docs": "/docs",
        "health": f"{settings.api_prefix}/health",
    }
