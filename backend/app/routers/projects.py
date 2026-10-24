from __future__ import annotations

import json
import re
from typing import Any

from fastapi import APIRouter, Body, Query
from fastapi.responses import Response

from ..schemas import CodeFileUpsert, ProjectCreate, ProjectUpdate, WorkspaceUpdate
from ..services import projects as service

router = APIRouter(prefix="/api/projects", tags=["projects"])


def _summary(project: dict[str, Any]) -> dict[str, Any]:
    workspace = project["workspace"]
    return {
        "id": project["id"], "name": project["name"], "description": project["description"],
        "boardId": project["boardId"], "framework": project["framework"], "fqbn": project["fqbn"],
        "createdAt": project["createdAt"], "updatedAt": project["updatedAt"],
        "componentCount": len(workspace.get("placedComponents", [])) if isinstance(workspace.get("placedComponents"), list) else 0,
        "wireCount": len(workspace.get("wires", [])) if isinstance(workspace.get("wires"), list) else 0,
        "fileCount": len(project["files"]),
    }


@router.get("")
def list_projects(q: str = Query(default="", max_length=120)) -> dict[str, Any]:
    items = service.list_projects(q)
    return {"items": [_summary(item) for item in items], "total": len(items)}


@router.post("", status_code=201)
def create_project(request: ProjectCreate) -> dict[str, Any]:
    project = service.create_project({
        "name": request.name, "description": request.description,
        "board_id": request.board_id, "framework": request.framework, "fqbn": request.fqbn,
    })
    return project


@router.post("/import", status_code=201)
def import_project(bundle: dict[str, Any] = Body(...)) -> dict[str, Any]:
    return service.import_project(bundle)


@router.get("/{project_id}")
def get_project(project_id: str) -> dict[str, Any]:
    return service.get_project(project_id)


@router.patch("/{project_id}")
def update_project(project_id: str, request: ProjectUpdate) -> dict[str, Any]:
    supplied = request.model_dump(exclude_unset=True)
    changes: dict[str, Any] = {}
    rename = supplied.get("name")
    if rename is not None:
        changes["name"] = rename
    if "description" in supplied:
        changes["description"] = supplied["description"] or ""
    for key in ("board_id", "framework", "fqbn"):
        if key in supplied:
            changes[key] = supplied[key]
    if "workspace" in supplied and supplied["workspace"] is not None:
        changes["workspace"] = supplied["workspace"]
    return service.update_project(project_id, changes)


@router.put("/{project_id}/workspace")
def save_workspace(project_id: str, request: WorkspaceUpdate) -> dict[str, Any]:
    return service.save_workspace(project_id, request.workspace)


@router.delete("/{project_id}")
def delete_project(project_id: str) -> dict[str, Any]:
    return service.delete_project(project_id)


@router.get("/{project_id}/files")
def list_code_files(project_id: str) -> dict[str, Any]:
    project = service.get_project(project_id)
    return {"items": project["files"], "total": len(project["files"])}


@router.put("/{project_id}/files")
def upsert_code_file(project_id: str, request: CodeFileUpsert) -> dict[str, Any]:
    return service.upsert_code_file(project_id, request.name, request.content, request.language)


@router.get("/{project_id}/files/{filename}")
def get_code_file(project_id: str, filename: str) -> dict[str, Any]:
    project = service.get_project(project_id)
    for item in project["files"]:
        if item.get("name") == filename:
            return item
    from fastapi import HTTPException
    raise HTTPException(status_code=404, detail="Code file not found.")


@router.delete("/{project_id}/files/{filename}")
def delete_code_file(project_id: str, filename: str) -> dict[str, Any]:
    return service.delete_code_file(project_id, filename)


@router.get("/{project_id}/export")
def export_project(project_id: str) -> Response:
    bundle = service.export_project(project_id)
    safe_name = re.sub(r"[^A-Za-z0-9._-]", "_", bundle["projectName"]).strip("._") or "CircuitraProject"
    payload = json.dumps(bundle, ensure_ascii=False, indent=2).encode("utf-8")
    return Response(
        content=payload,
        media_type="application/json",
        headers={"Content-Disposition": f'attachment; filename="{safe_name}.circuitra"'},
    )
