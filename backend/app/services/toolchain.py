from __future__ import annotations

import re
import shutil
import subprocess
import tempfile
from pathlib import Path
from typing import Any
from uuid import uuid4

from fastapi import HTTPException

from ..config import settings
from .projects import get_project, project_directory

FQBN_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._:+-]{1,239}$")


def _cli_path() -> str | None:
    return shutil.which("arduino-cli")


def _run(arguments: list[str], timeout: int, *, cwd: Path | None = None) -> dict[str, Any]:
    try:
        result = subprocess.run(
            arguments,
            cwd=str(cwd) if cwd else None,
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=timeout,
            check=False,
            shell=False,
        )
    except subprocess.TimeoutExpired as exc:
        raise HTTPException(status_code=504, detail=f"Toolchain command timed out after {timeout} seconds.") from exc
    except OSError as exc:
        raise HTTPException(status_code=503, detail=f"Could not launch toolchain command: {exc}") from exc
    return {
        "exitCode": result.returncode,
        "stdout": result.stdout[-16000:],
        "stderr": result.stderr[-16000:],
        "command": arguments,
    }


def arduino_cli_status() -> dict[str, Any]:
    path = _cli_path()
    if not path:
        return {"installed": False, "path": None, "version": None, "message": "Arduino CLI was not found on PATH. Install it and restart the backend terminal."}
    try:
        result = subprocess.run([path, "version"], capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=5, shell=False, check=False)
        output = (result.stdout or result.stderr).strip()[:500]
        return {"installed": result.returncode == 0, "path": path, "version": output or None, "message": None if result.returncode == 0 else "Arduino CLI could not report its version."}
    except (OSError, subprocess.TimeoutExpired) as exc:
        return {"installed": False, "path": path, "version": None, "message": f"Arduino CLI version check failed: {exc}"}


def serial_ports() -> dict[str, Any]:
    try:
        from serial.tools import list_ports
    except ImportError:
        return {"available": False, "ports": [], "message": "pyserial is not installed. Run pip install -r requirements.txt."}
    try:
        items = []
        for port in list_ports.comports():
            items.append({
                "device": port.device,
                "description": port.description or port.device,
                "manufacturer": port.manufacturer,
                "vid": f"{port.vid:04x}" if port.vid is not None else None,
                "pid": f"{port.pid:04x}" if port.pid is not None else None,
            })
        return {"available": True, "ports": items, "message": None}
    except Exception as exc:
        return {"available": False, "ports": [], "message": f"Unable to enumerate serial ports: {exc}"}


def status() -> dict[str, Any]:
    cli = arduino_cli_status()
    ports = serial_ports()
    return {
        "arduinoCli": cli,
        "serial": ports,
        "simulation": {
            "configured": False,
            "engine": None,
            "message": "No executable simulation engine is configured. Wokwi Elements currently provide 2D visuals and pin coordinates only; they do not run the circuit.",
        },
    }


def _validate_fqbn(fqbn: str | None, project: dict[str, Any]) -> str:
    value = fqbn or project.get("fqbn")
    if not isinstance(value, str) or not value.strip():
        raise HTTPException(status_code=422, detail="Select a board FQBN before compiling. Circuitra does not silently assume a board.")
    value = value.strip()
    if not FQBN_RE.fullmatch(value):
        raise HTTPException(status_code=422, detail="Invalid FQBN format. Example format: arduino:avr:uno.")
    return value


def _stage_sketch(project: dict[str, Any], temp_root: Path) -> tuple[Path, Path]:
    files = project.get("files", [])
    ino_files = [item for item in files if isinstance(item, dict) and str(item.get("name", "")).lower().endswith(".ino")]
    if not ino_files:
        raise HTTPException(status_code=422, detail="This project has no .ino sketch. Add and save an Arduino sketch before compiling.")
    if not files:
        raise HTTPException(status_code=422, detail="This project contains no source files.")
    base = re.sub(r"[^A-Za-z0-9_-]", "_", str(project.get("name") or "CircuitraSketch")).strip("_-") or "CircuitraSketch"
    base = base[:50]
    sketch_dir = temp_root / base
    sketch_dir.mkdir(parents=True, exist_ok=True)
    primary = sorted(ino_files, key=lambda item: item["name"].casefold())[0]
    (sketch_dir / f"{base}.ino").write_text(str(primary.get("content", "")), encoding="utf-8", newline="")
    for item in files:
        filename = str(item.get("name", ""))
        suffix = Path(filename).suffix.lower()
        if suffix not in {".ino", ".cpp", ".c", ".h"}:
            continue
        if item is primary:
            continue
        if suffix == ".ino" and Path(filename).stem == base:
            # The generated root sketch already uses this name; don't overwrite it.
            continue
        (sketch_dir / filename).write_text(str(item.get("content", "")), encoding="utf-8", newline="")
    output_dir = project_directory(project["id"]) / "build"
    if output_dir.exists():
        shutil.rmtree(output_dir)
    output_dir.mkdir(parents=True, exist_ok=True)
    return sketch_dir, output_dir


def compile_editor_files( requested_fqbn: str | None, files: list[Any] ) -> dict[str, Any]:
    # Validate the target board.
    fqbn = (requested_fqbn or "").strip()

    if not fqbn or not FQBN_RE.fullmatch(fqbn):
        raise HTTPException(
            status_code=422,
            detail="A valid board FQBN is required.",
        )

    cli = _cli_path()
    if not cli:
        raise HTTPException(
            status_code=503,
            detail="Arduino CLI was not found on PATH.",
        )

    if not files:
        raise HTTPException(status_code=422, detail="No source files supplied.")

    allowed_extensions = {".ino", ".cpp", ".c", ".h"}
    validated_files = []
    seen_names = set()
    total_size = 0

    for item in files:
        filename = item.name
        content = item.content

        if (
            not filename
            or filename != Path(filename).name
            or "\\" in filename
            or any(ord(char) < 32 for char in filename)
        ):
            raise HTTPException(status_code=422, detail=f"Invalid filename: {filename}")

        suffix = Path(filename).suffix.lower()
        if suffix not in allowed_extensions and suffix != ".txt":
            raise HTTPException(status_code=422, detail=f"Unsupported file: {filename}")

        if filename.casefold() in seen_names:
            raise HTTPException(status_code=422, detail=f"Duplicate filename: {filename}")

        seen_names.add(filename.casefold())
        total_size += len(content.encode("utf-8"))

        validated_files.append((filename, content, suffix))

    if total_size > 8 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="Total source size exceeds 8 MB.")

    ino_files = [item for item in validated_files if item[2] == ".ino"]

    if not ino_files:
        raise HTTPException(
            status_code=422,
            detail="Add at least one .ino file before compiling.",
        )

    settings.data_dir.mkdir(parents=True, exist_ok=True)

    # Keep compiled firmware in a persistent output directory.
    output_dir = settings.data_dir / "editor-builds" / uuid4().hex
    output_dir.mkdir(parents=True, exist_ok=True)

    with tempfile.TemporaryDirectory(
        prefix="circuitra-editor-",
        dir=settings.data_dir,
    ) as temp_name:
        base = "CircuitraSketch"
        sketch_dir = Path(temp_name) / base
        sketch_dir.mkdir(parents=True, exist_ok=True)

        primary = sorted(ino_files, key=lambda item: item[0].casefold())[0]

        (sketch_dir / f"{base}.ino").write_text(
            primary[1],
            encoding="utf-8",
        )

        for filename, content, suffix in validated_files:
            if suffix == ".txt" or filename == primary[0]:
                continue

            if suffix == ".ino" and Path(filename).stem == base:
                continue

            (sketch_dir / filename).write_text(
                content,
                encoding="utf-8",
            )

        result = _run(
            [
                cli,
                "compile",
                "--fqbn",
                fqbn,
                "--output-dir",
                str(output_dir),
                str(sketch_dir),
            ],
            settings.build_timeout_seconds,
        )

    return {
        "success": result["exitCode"] == 0,
        "fqbn": fqbn,
        "exitCode": result["exitCode"],
        "stdout": result["stdout"],
        "stderr": result["stderr"],
        "command": result["command"],
        "artifactDirectory": str(output_dir),
        "message": (
            "Compilation successful."
            if result["exitCode"] == 0
            else "Compilation failed. See compiler output."
        ),
    }


def build_project(project_id: str, requested_fqbn: str | None = None) -> dict[str, Any]:
    project = get_project(project_id)
    fqbn = _validate_fqbn(requested_fqbn, project)
    cli = _cli_path()
    if not cli:
        raise HTTPException(status_code=503, detail="Arduino CLI was not found on PATH. Install Arduino CLI, then restart Circuitra's backend.")
    settings.data_dir.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="circuitra-build-", dir=settings.data_dir) as temp_name:
        sketch_dir, output_dir = _stage_sketch(project, Path(temp_name))
        result = _run([cli, "compile", "--fqbn", fqbn, "--output-dir", str(output_dir), str(sketch_dir)], settings.build_timeout_seconds)
        return {
            "success": result["exitCode"] == 0,
            "projectId": project_id,
            "fqbn": fqbn,
            "exitCode": result["exitCode"],
            "stdout": result["stdout"],
            "stderr": result["stderr"],
            "command": result["command"],
            "artifactDirectory": str(output_dir),
            "message": "Build finished." if result["exitCode"] == 0 else "Compilation failed. See the compiler output.",
        }


def upload_project(project_id: str, requested_fqbn: str | None, port: str) -> dict[str, Any]:
    project = get_project(project_id)
    fqbn = _validate_fqbn(requested_fqbn, project)
    cli = _cli_path()
    if not cli:
        raise HTTPException(status_code=503, detail="Arduino CLI was not found on PATH. Install Arduino CLI, then restart Circuitra's backend.")
    port_result = serial_ports()
    if not port_result["available"]:
        raise HTTPException(status_code=503, detail=port_result["message"])
    known_ports = {item["device"] for item in port_result["ports"]}
    if port not in known_ports:
        raise HTTPException(status_code=422, detail="The selected serial port is not currently detected. Refresh the hardware port list and select a detected port.")
    settings.data_dir.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="circuitra-upload-", dir=settings.data_dir) as temp_name:
        sketch_dir, output_dir = _stage_sketch(project, Path(temp_name))
        compile_result = _run([cli, "compile", "--fqbn", fqbn, "--output-dir", str(output_dir), str(sketch_dir)], settings.build_timeout_seconds)
        if compile_result["exitCode"] != 0:
            return {
                "success": False, "stage": "compile", "projectId": project_id, "fqbn": fqbn, "port": port,
                "exitCode": compile_result["exitCode"], "stdout": compile_result["stdout"], "stderr": compile_result["stderr"],
                "message": "Upload stopped because compilation failed; no firmware was uploaded.",
            }
        upload_result = _run([cli, "upload", "--fqbn", fqbn, "--port", port, "--input-dir", str(output_dir), str(sketch_dir)], settings.upload_timeout_seconds)
        return {
            "success": upload_result["exitCode"] == 0,
            "stage": "upload",
            "projectId": project_id,
            "fqbn": fqbn,
            "port": port,
            "exitCode": upload_result["exitCode"],
            "compileStdout": compile_result["stdout"],
            "stdout": upload_result["stdout"],
            "stderr": upload_result["stderr"],
            "command": upload_result["command"],
            "message": "Firmware upload finished." if upload_result["exitCode"] == 0 else "Firmware upload failed. Check port, board selection, cable and bootloader state.",
        }
