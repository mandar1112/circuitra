from __future__ import annotations

import asyncio
from contextlib import suppress

from fastapi import APIRouter, HTTPException, Query, WebSocket, WebSocketDisconnect

from ..schemas import BuildRequest, CompileEditorRequest, UploadRequest
from ..services.toolchain import ( arduino_cli_status, build_project, compile_editor_files, serial_ports, upload_project)
router = APIRouter(prefix="/api", tags=["toolchain and hardware"])


@router.get("/toolchains/arduino")
def arduino_status() -> dict:
    return arduino_cli_status()


@router.post("/toolchains/arduino/compile-editor")
def compile_editor(request: CompileEditorRequest) -> dict:
    return compile_editor_files(request.fqbn, request.files)


@router.get("/hardware/ports")
def get_serial_ports() -> dict:
    return serial_ports()


@router.post("/projects/{project_id}/build")
def build(project_id: str, request: BuildRequest | None = None) -> dict:
    return build_project(project_id, request.fqbn if request else None)


@router.post("/projects/{project_id}/upload")
def upload(project_id: str, request: UploadRequest) -> dict:
    return upload_project(project_id, request.fqbn, request.port)


@router.websocket("/hardware/serial/stream")
async def serial_stream(websocket: WebSocket, port: str = Query(..., min_length=1, max_length=300), baud_rate: int = Query(default=115200, ge=300, le=2_000_000)) -> None:
    await websocket.accept()
    try:
        from serial import Serial
        from serial.tools import list_ports
    except ImportError:
        await websocket.send_json({"type": "error", "message": "pyserial is not installed. Run pip install -r requirements.txt."})
        await websocket.close(code=1011)
        return

    known_ports = {item.device for item in list_ports.comports()}
    if port not in known_ports:
        await websocket.send_json({"type": "error", "message": "The requested port is not currently detected."})
        await websocket.close(code=1008)
        return

    serial_connection = None
    try:
        serial_connection = Serial(port=port, baudrate=baud_rate, timeout=0.4, write_timeout=0.4)
        await websocket.send_json({"type": "status", "port": port, "baudRate": baud_rate, "message": "Serial monitor connected (read-only)."})
        while True:
            line = await asyncio.to_thread(serial_connection.readline)
            if line:
                await websocket.send_json({"type": "data", "port": port, "text": line.decode("utf-8", errors="replace").rstrip("\r\n")})
            else:
                # Receive is used to detect a client disconnect while no serial data arrives.
                # The monitor intentionally does not write arbitrary commands to the device.
                try:
                    message = await asyncio.wait_for(websocket.receive_text(), timeout=0.02)
                    if message.strip().lower() in {"close", "stop"}:
                        break
                except asyncio.TimeoutError:
                    continue
    except WebSocketDisconnect:
        pass
    except Exception as exc:
        with suppress(Exception):
            await websocket.send_json({"type": "error", "message": f"Serial monitor failed: {exc}"})
    finally:
        if serial_connection is not None:
            with suppress(Exception):
                serial_connection.close()
        with suppress(Exception):
            await websocket.close()
