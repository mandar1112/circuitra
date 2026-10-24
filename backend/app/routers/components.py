from __future__ import annotations

from fastapi import APIRouter, HTTPException, Query

from ..services.catalogue import CatalogueError, catalogue

router = APIRouter(prefix="/api/components", tags=["components"])


@router.get("")
def search_components(
    q: str = Query(default="", max_length=160),
    library: str | None = Query(default=None, max_length=120),
    category: str | None = Query(default=None, max_length=120),
    limit: int = Query(default=40, ge=1, le=100),
    offset: int = Query(default=0, ge=0, le=1_000_000),
) -> dict:
    try:
        return catalogue.search(q, library, category, limit, offset)
    except CatalogueError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@router.get("/{component_id}")
def get_component(component_id: str) -> dict:
    try:
        component = catalogue.get(component_id)
    except CatalogueError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    if component is None:
        raise HTTPException(status_code=404, detail="Component ID was not found in Circuitra's available catalogue.")
    return component
