from __future__ import annotations

import json
import re
import shutil
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from fastapi import HTTPException

from ..config import settings
from ..db import init_db, transaction

SUPPORTED_EXTENSIONS = {".ino", ".cpp", ".h", ".c", ".txt"}


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def default_workspace() -> dict[str, Any]:
    # Blank workspace by design: no board, components, wires or demo project are fabricated.
    return {
        "editorMode": "2d",
        "activeTool": None,
        "openTools": [],
        "panelOpen": False,
        "panelMinimized": False,
        "selectedBoard": None,
        "placedComponents": [],
        "wires": [],
        "selectedComponentId": None,
        "codeFiles": [],
        "activeCodeFileId": None,
    }


def _json_load(value: str, fallback: Any) -> Any:
    try:
        return json.loads(value)
    except (json.JSONDecodeError, TypeError):
        return fallback


def _row_to_project(row: Any) -> dict[str, Any]:
    workspace = _json_load(row["workspace_json"], default_workspace())
    files = _json_load(row["files_json"], [])
    if not isinstance(workspace, dict):
        workspace = default_workspace()
    if not isinstance(files, list):
        files = []
    workspace = dict(workspace)
    workspace["codeFiles"] = files
    if workspace.get("activeCodeFileId") is None and files:
        workspace["activeCodeFileId"] = files[0].get("id")
    return {
        "id": row["id"],
        "name": row["name"],
        "description": row["description"],
        "boardId": row["board_id"],
        "framework": row["framework"],
        "fqbn": row["fqbn"],
        "createdAt": row["created_at"],
        "updatedAt": row["updated_at"],
        "workspace": workspace,
        "files": files,
    }


def project_directory(project_id: str) -> Path:
    return settings.projects_dir / project_id


def _safe_code_filename(filename: str) -> str:
    value = filename.strip()
    if not value or value in {".", ".."} or Path(value).name != value or "/" in value or "\\" in value:
        raise HTTPException(status_code=422, detail="Code file name must be a simple filename, without folder paths.")
    suffix = Path(value).suffix.lower()
    if suffix not in SUPPORTED_EXTENSIONS:
        raise HTTPException(status_code=422, detail=f"Unsupported code file extension {suffix or '(none)'}. Use .ino, .cpp, .h, .c or .txt.")
    if any(ord(char) < 32 for char in value):
        raise HTTPException(status_code=422, detail="Code file name contains an invalid control character.")
    return value


def _infer_language(filename: str) -> str:
    suffix = Path(filename).suffix.lower()
    return {".ino": "ino", ".cpp": "cpp", ".h": "h", ".c": "c", ".txt": "txt"}[suffix]


def _save_project_files(project: dict[str, Any]) -> None:
    settings.projects_dir.mkdir(parents=True, exist_ok=True)
    root = project_directory(project["id"])
    src_dir = root / "src"
    src_dir.mkdir(parents=True, exist_ok=True)

    # The project directory only contains filenames that pass _safe_code_filename.
    expected = {item["name"] for item in project["files"] if isinstance(item, dict) and isinstance(item.get("name"), str)}
    for existing in src_dir.iterdir():
        if existing.is_file() and existing.suffix.lower() in SUPPORTED_EXTENSIONS and existing.name not in expected:
            existing.unlink(missing_ok=True)
    for item in project["files"]:
        filename = _safe_code_filename(item["name"])
        target = src_dir / filename
        target.write_text(str(item.get("content", "")), encoding="utf-8", newline="")

    bundle = {
        "format": "circuitra-project",
        "schemaVersion": 1,
        "projectName": project["name"],
        "savedAt": project["updatedAt"],
        "workspace": project["workspace"],
        "metadata": {
            "id": project["id"],
            "description": project["description"],
            "boardId": project["boardId"],
            "framework": project["framework"],
            "fqbn": project["fqbn"],
        },
    }
    root.mkdir(parents=True, exist_ok=True)
    temp = root / "project.json.tmp"
    temp.write_text(json.dumps(bundle, ensure_ascii=False, indent=2), encoding="utf-8")
    temp.replace(root / "project.json")


def _fetch(connection: Any, project_id: str) -> dict[str, Any] | None:
    row = connection.execute("SELECT * FROM projects WHERE id = ?", (project_id,)).fetchone()
    return _row_to_project(row) if row else None


def list_projects(query: str = "") -> list[dict[str, Any]]:
    init_db()
    with transaction() as connection:
        if query.strip():
            pattern = f"%{query.strip()[:120]}%"
            rows = connection.execute(
                "SELECT * FROM projects WHERE name LIKE ? OR description LIKE ? ORDER BY updated_at DESC",
                (pattern, pattern),
            ).fetchall()
        else:
            rows = connection.execute("SELECT * FROM projects ORDER BY updated_at DESC").fetchall()
        return [_row_to_project(row) for row in rows]


def get_project(project_id: str) -> dict[str, Any]:
    init_db()
    with transaction() as connection:
        project = _fetch(connection, project_id)
    if project is None:
        raise HTTPException(status_code=404, detail="Project not found.")
    return project


def create_project(data: dict[str, Any]) -> dict[str, Any]:
    init_db()
    now = utc_now()
    project_id = uuid.uuid4().hex
    workspace = default_workspace()
    files: list[dict[str, Any]] = []
    with transaction() as connection:
        connection.execute(
            "INSERT INTO projects (id,name,description,board_id,framework,fqbn,created_at,updated_at,workspace_json,files_json) VALUES (?,?,?,?,?,?,?,?,?,?)",
            (project_id, data["name"], data.get("description", ""), data.get("board_id"), data.get("framework"), data.get("fqbn"), now, now, json.dumps(workspace), json.dumps(files)),
        )
        project = _fetch(connection, project_id)
    assert project is not None
    _save_project_files(project)
    return project


def update_project(project_id: str, changes: dict[str, Any]) -> dict[str, Any]:
    init_db()
    allowed = {"name", "description", "board_id", "framework", "fqbn"}
    now = utc_now()
    with transaction() as connection:
        current = _fetch(connection, project_id)
        if current is None:
            raise HTTPException(status_code=404, detail="Project not found.")
        workspace = current["workspace"]
        if "workspace" in changes and changes["workspace"] is not None:
            workspace = changes["workspace"]
        assignments: list[str] = []
        values: list[Any] = []
        mapping = {"name": "name", "description": "description", "board_id": "board_id", "framework": "framework", "fqbn": "fqbn"}
        for input_key in allowed:
            if input_key in changes:
                assignments.append(f"{mapping[input_key]} = ?")
                values.append(changes[input_key])
        assignments.extend(["workspace_json = ?", "updated_at = ?"])
        values.extend([json.dumps(workspace, ensure_ascii=False), now, project_id])
        connection.execute(f"UPDATE projects SET {', '.join(assignments)} WHERE id = ?", values)
        project = _fetch(connection, project_id)
    assert project is not None
    _save_project_files(project)
    return project


def save_workspace(project_id: str, workspace: dict[str, Any]) -> dict[str, Any]:
    return update_project(project_id, {"workspace": workspace})


def upsert_code_file(project_id: str, filename: str, content: str, language: str | None = None) -> dict[str, Any]:
    filename = _safe_code_filename(filename)
    inferred = _infer_language(filename)
    if language and language != inferred:
        raise HTTPException(status_code=422, detail=f"Language '{language}' does not match the '{Path(filename).suffix}' file extension.")
    project = get_project(project_id)
    files = list(project["files"])
    existing = next((item for item in files if item.get("name") == filename), None)
    item = {
        "id": existing["id"] if existing else f"code-{uuid.uuid4().hex[:16]}",
        "name": filename,
        "language": inferred,
        "content": content,
    }
    if existing:
        files = [item if part.get("name") == filename else part for part in files]
    else:
        files.append(item)
    files.sort(key=lambda part: (part["name"].casefold()))
    workspace = dict(project["workspace"])
    workspace["codeFiles"] = files
    if not workspace.get("activeCodeFileId"):
        workspace["activeCodeFileId"] = item["id"]
    now = utc_now()
    with transaction() as connection:
        connection.execute("UPDATE projects SET files_json = ?, workspace_json = ?, updated_at = ? WHERE id = ?", (json.dumps(files, ensure_ascii=False), json.dumps(workspace, ensure_ascii=False), now, project_id))
        updated = _fetch(connection, project_id)
    assert updated is not None
    _save_project_files(updated)
    return item


def delete_code_file(project_id: str, filename: str) -> dict[str, Any]:
    filename = _safe_code_filename(filename)
    project = get_project(project_id)
    files = [item for item in project["files"] if item.get("name") != filename]
    if len(files) == len(project["files"]):
        raise HTTPException(status_code=404, detail="Code file not found.")
    workspace = dict(project["workspace"])
    workspace["codeFiles"] = files
    if workspace.get("activeCodeFileId") not in {item.get("id") for item in files}:
        workspace["activeCodeFileId"] = files[0]["id"] if files else None
    now = utc_now()
    with transaction() as connection:
        connection.execute("UPDATE projects SET files_json = ?, workspace_json = ?, updated_at = ? WHERE id = ?", (json.dumps(files, ensure_ascii=False), json.dumps(workspace, ensure_ascii=False), now, project_id))
        updated = _fetch(connection, project_id)
    assert updated is not None
    _save_project_files(updated)
    return {"deleted": filename, "remainingFiles": len(files)}


def delete_project(project_id: str) -> dict[str, Any]:
    init_db()
    with transaction() as connection:
        row = connection.execute("SELECT id FROM projects WHERE id = ?", (project_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Project not found.")
        connection.execute("DELETE FROM projects WHERE id = ?", (project_id,))
    root = project_directory(project_id)
    if root.exists():
        shutil.rmtree(root)
    return {"deleted": project_id}


def export_project(project_id: str) -> dict[str, Any]:
    project = get_project(project_id)
    return {
        "format": "circuitra-project",
        "schemaVersion": 1,
        "projectName": project["name"],
        "savedAt": project["updatedAt"],
        "workspace": project["workspace"],
        "metadata": {
            "id": project["id"], "description": project["description"],
            "boardId": project["boardId"], "framework": project["framework"], "fqbn": project["fqbn"],
        },
    }


def import_project(bundle: dict[str, Any]) -> dict[str, Any]:
    if bundle.get("format") != "circuitra-project" or bundle.get("schemaVersion") != 1 or not isinstance(bundle.get("workspace"), dict):
        raise HTTPException(status_code=422, detail="Unsupported .circuitra bundle. Expected format 'circuitra-project', schemaVersion 1 and a workspace object.")
    workspace = dict(bundle["workspace"])
    if not isinstance(workspace.get("placedComponents", []), list) or not isinstance(workspace.get("openTools", []), list):
        raise HTTPException(status_code=422, detail="The .circuitra workspace has an invalid structure.")
    meta = bundle.get("metadata") if isinstance(bundle.get("metadata"), dict) else {}
    name = bundle.get("projectName") if isinstance(bundle.get("projectName"), str) else "Imported Circuitra Project"
    name = name.strip()[:120] or "Imported Circuitra Project"
    new_project = create_project({"name": name, "description": str(meta.get("description") or ""), "board_id": meta.get("boardId"), "framework": meta.get("framework"), "fqbn": meta.get("fqbn")})
    files = workspace.get("codeFiles", [])
    if isinstance(files, list):
        for item in files:
            if not isinstance(item, dict) or not isinstance(item.get("name"), str) or not isinstance(item.get("content"), str):
                continue
            upsert_code_file(new_project["id"], item["name"], item["content"], item.get("language"))
    # Keep the imported interaction state, but files remain validated source records.
    final_workspace = dict(workspace)
    final_workspace["codeFiles"] = get_project(new_project["id"])["files"]
    return save_workspace(new_project["id"], final_workspace)
