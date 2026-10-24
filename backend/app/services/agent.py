from __future__ import annotations

import json
import re
from collections import defaultdict
from typing import Any, AsyncIterator

from fastapi import HTTPException

from .ai import AIUnavailable, ai_service
from .catalogue import CatalogueError, catalogue
from .projects import get_project


MAX_PLAN_COMPONENTS = 18
MAX_PLAN_CONNECTIONS = 60


def _event(event: dict[str, Any]) -> bytes:
    return (json.dumps(event, ensure_ascii=False, separators=(",", ":")) + "\n").encode("utf-8")


def _normalise_placement(raw: Any, index: int) -> dict[str, int]:
    if not isinstance(raw, dict):
        raw = {}
    def bounded(name: str, fallback: int, minimum: int, maximum: int) -> int:
        value = raw.get(name)
        if isinstance(value, (int, float)) and not isinstance(value, bool):
            return int(max(minimum, min(maximum, value)))
        return fallback
    return {
        "x": bounded("x", 150 + (index % 3) * 230, 0, 10000),
        "y": bounded("y", 120 + (index // 3) * 170, 0, 10000),
        "rotation": bounded("rotation", 0, 0, 270) % 360,
    }


def _normalise_plan(raw: dict[str, Any], candidates: list[dict[str, Any]]) -> dict[str, Any]:
    candidate_by_id = {item["id"]: item for item in candidates}
    requested_components = raw.get("selectedComponents", [])
    if not isinstance(requested_components, list):
        requested_components = []
    selected: list[dict[str, Any]] = []
    instance_keys: set[str] = set()
    verified_pins: dict[str, set[str]] = {}
    counts_by_prefix: defaultdict[str, int] = defaultdict(int)
    for index, item in enumerate(requested_components[:MAX_PLAN_COMPONENTS]):
        if not isinstance(item, dict):
            continue
        component_id = item.get("componentId")
        if not isinstance(component_id, str) or component_id not in candidate_by_id:
            continue
        key = item.get("componentKey")
        if not isinstance(key, str) or not key.strip() or key in instance_keys:
            key = f"component-{index + 1}"
            while key in instance_keys:
                key = f"component-{index + 2}-{len(instance_keys)}"
        key = re.sub(r"[^A-Za-z0-9_-]", "-", key.strip())[:80] or f"component-{index+1}"
        while key in instance_keys:
            key = f"{key}-{len(instance_keys)+1}"
        instance_keys.add(key)
        candidate = candidate_by_id[component_id]
        pin_ids = {pin["id"] for pin in candidate.get("pins", []) if isinstance(pin, dict) and isinstance(pin.get("id"), str)}
        if not pin_ids:
            pin_ids = catalogue.verified_pin_ids(component_id)
        verified_pins[key] = pin_ids
        prefix = candidate.get("referencePrefix")
        if not isinstance(prefix, str) or not prefix.strip():
            prefix = "U" if candidate.get("category") == "Boards" else "X"
        counts_by_prefix[prefix] += 1
        reference = item.get("reference")
        if not isinstance(reference, str) or not reference.strip():
            reference = f"{prefix}{counts_by_prefix[prefix]}"
        else:
            reference = reference.strip()[:32]
        reason = item.get("reason")
        if not isinstance(reason, str) or not reason.strip():
            reason = "Selected for the requested circuit."
        reason = reason.strip()[:500]
        allowed_properties = set()
        for prop in candidate.get("properties", []):
            if isinstance(prop, dict):
                for property_key in (prop.get("id"), prop.get("name")):
                    if isinstance(property_key, str):
                        allowed_properties.add(property_key)
        raw_properties = item.get("properties")
        properties: dict[str, str] = {}
        if isinstance(raw_properties, dict):
            for prop_key, prop_value in raw_properties.items():
                if isinstance(prop_key, str) and prop_key in allowed_properties and isinstance(prop_value, (str, int, float, bool)):
                    properties[prop_key] = str(prop_value)[:160]
        placement = _normalise_placement(item.get("placement"), len(selected))
        selected.append({
            "componentKey": key,
            "componentId": component_id,
            "name": candidate["name"],
            "library": candidate["library"],
            "reference": reference,
            "reason": reason,
            "placement": placement,
            "properties": properties,
        })
    if not selected:
        raise AIUnavailable("The model did not select any valid component IDs from the available catalogue. Try a more specific prompt or choose a model with better instruction following.")

    connections: list[dict[str, Any]] = []
    raw_connections = raw.get("connections", [])
    invalid_connections = 0
    if isinstance(raw_connections, list):
        for item in raw_connections[:MAX_PLAN_CONNECTIONS * 2]:
            if not isinstance(item, dict):
                invalid_connections += 1
                continue
            from_value = item.get("from")
            to_value = item.get("to")
            if not isinstance(from_value, dict) or not isinstance(to_value, dict):
                invalid_connections += 1
                continue
            from_key, from_pin = from_value.get("componentKey"), from_value.get("pinId")
            to_key, to_pin = to_value.get("componentKey"), to_value.get("pinId")
            if not all(isinstance(v, str) and v for v in (from_key, from_pin, to_key, to_pin)):
                invalid_connections += 1
                continue
            if from_key not in verified_pins or to_key not in verified_pins or from_key == to_key:
                invalid_connections += 1
                continue
            if from_pin not in verified_pins[from_key] or to_pin not in verified_pins[to_key]:
                invalid_connections += 1
                continue
            connections.append({
                "from": {"componentKey": from_key, "pinId": from_pin},
                "to": {"componentKey": to_key, "pinId": to_pin},
                "reason": str(item.get("reason") or "AI-proposed connection")[:500],
            })
            if len(connections) >= MAX_PLAN_CONNECTIONS:
                break
    summary = raw.get("summary")
    if not isinstance(summary, str) or not summary.strip():
        summary = "Review the proposed parts and connections before adding the design to the canvas."
    summary = summary.strip()[:1500]
    warning = "This is an AI-proposed draft. Component IDs and pin IDs were checked against the available catalogue; electrical rules, power limits, pin compatibility and simulation have not been validated. Verify the design before connecting real hardware."
    summary = f"{summary} {warning}"
    if invalid_connections:
        summary += f" {invalid_connections} proposed connection(s) were omitted because component or pin IDs could not be verified."
    return {"summary": summary, "selectedComponents": selected, "connections": connections}


async def create_circuit_plan(prompt: str, project_id: str | None = None) -> dict[str, Any]:
    try:
        candidates = catalogue.find_plan_candidates(prompt, limit=30)
    except CatalogueError as exc:
        raise AIUnavailable(str(exc)) from exc
    if not candidates:
        raise AIUnavailable("No matching component definitions were found. Check that Circuitra Essentials is installed and, for imported KiCad parts, configure CIRCUITRA_CATALOGUE_PATH.")

    project_context: dict[str, Any] | None = None
    if project_id:
        try:
            project = get_project(project_id)
        except HTTPException as exc:
            raise AIUnavailable(f"The requested project could not be loaded: {exc.detail}") from exc
        workspace = project.get("workspace", {})
        project_context = {
            "name": project.get("name"),
            "boardId": project.get("boardId"),
            "framework": project.get("framework"),
            "placedComponentIds": [part.get("componentId") for part in workspace.get("placedComponents", []) if isinstance(part, dict)],
            "codeFileNames": [file.get("name") for file in project.get("files", []) if isinstance(file, dict)],
        }

    system_prompt = """You are Circuitra's IoT circuit-planning agent. Produce a conservative, reviewable design draft from the exact candidate components supplied by the backend. Return one JSON object only with this schema: {\"summary\": string, \"selectedComponents\": [{\"componentKey\": string, \"componentId\": string, \"reason\": string, \"reference\": string, \"placement\": {\"x\": number, \"y\": number, \"rotation\": number}, \"properties\": {}}], \"connections\": [{\"from\": {\"componentKey\": string, \"pinId\": string}, \"to\": {\"componentKey\": string, \"pinId\": string}, \"reason\": string}]}. Use only componentId values from candidates and only exact pin IDs shown for each candidate. Every selected component must have a unique componentKey. Use the smallest set of parts that reasonably serves the prompt. If a required part is missing from the catalogue, do not invent it; explain the limitation in summary and produce only a useful partial design if possible. Do not claim electrical validation, physical compatibility, compilation, simulation or testing has happened. For connections, prefer explicit power, ground, signal and current-limiting parts when they are in the catalogue, but do not guess a pin that is not shown. Keep coordinates in canvas CSS pixels and rotation at 0, 90, 180 or 270. Do not return Markdown, code fences or prose outside the JSON object."""
    user_prompt = json.dumps({
        "request": prompt,
        "outputMode": "2d",
        "projectContext": project_context,
        "availableComponents": candidates,
        "constraints": [
            "Component IDs and pin IDs are authoritative; never invent IDs.",
            "Only propose wires between two selected component keys.",
            "If no viable exact component exists, explain the missing part.",
            "A human must review the design before real hardware is connected.",
        ],
    }, ensure_ascii=False)
    raw = await ai_service.generate_json(system_prompt, user_prompt)
    return _normalise_plan(raw, candidates)


async def stream_circuit_plan(prompt: str, project_id: str | None = None) -> AsyncIterator[bytes]:
    yield _event({"type": "status", "stage": "requirements", "message": "Interpreting the requested circuit and any open project context."})
    try:
        status = catalogue.status()
        candidates = catalogue.find_plan_candidates(prompt, limit=30)
        yield _event({"type": "status", "stage": "catalogue", "message": f"Loaded {status['essentialsCount']} Circuitra Essentials components and {status['kicadComponentCount']} imported KiCad components; narrowed planning to {len(candidates)} real catalogue definitions."})
        yield _event({"type": "status", "stage": "agent", "message": "Asking the configured AI model to select exact parts and propose pin-to-pin connections."})
        plan = await create_circuit_plan(prompt, project_id)
        for component in plan["selectedComponents"]:
            yield _event({"type": "component_selected", **component})
        for connection in plan["connections"]:
            yield _event({"type": "connection_proposed", **connection})
        yield _event({"type": "plan_complete", "summary": plan["summary"]})
    except (AIUnavailable, CatalogueError) as exc:
        yield _event({"type": "error", "message": str(exc)})
    except Exception as exc:  # keep stack traces in server logs, not in the user's workspace
        yield _event({"type": "error", "message": f"Circuit planning failed safely: {type(exc).__name__}. Check the backend console for details."})


def make_code_system_prompt() -> str:
    return """You generate firmware for the Circuitra IoT engineering platform. Return compilable Arduino C/C++ source appropriate to the user-selected board and framework context. Do not assume a board, sensor, library, pin number, voltage, or connection unless supplied by the user or circuit context. If required information is missing, place short TODO comments in code and return a separate assumptions list. Avoid unsafe mains wiring. Never claim you compiled or tested the result. Return plain source code only, without Markdown fences."""


async def generate_firmware(prompt: str, board_id: str | None, framework: str | None, circuit: dict[str, Any] | None, existing_files: list[dict[str, str]]) -> dict[str, Any]:
    context = {
        "task": prompt,
        "boardId": board_id,
        "framework": framework,
        "circuit": circuit,
        "existingFiles": existing_files,
    }
    code = await ai_service.generate_text(make_code_system_prompt(), json.dumps(context, ensure_ascii=False))
    code = re.sub(r"^```(?:cpp|c\+\+|c|ino)?\s*|\s*```$", "", code.strip(), flags=re.IGNORECASE)
    if not code.strip():
        raise AIUnavailable("The AI model returned empty firmware code.")
    return {
        "language": "cpp",
        "filename": "main.ino",
        "code": code,
        "summary": "Generated source draft. It has not been compiled or uploaded.",
        "warnings": ["Review pin assignments, library requirements, voltage/current limits and board compatibility before using hardware."],
    }
