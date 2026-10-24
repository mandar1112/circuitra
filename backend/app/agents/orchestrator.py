from __future__ import annotations

import json
import re
import uuid
from collections import defaultdict
from typing import Any

from ..config import settings
from ..services.ai import AIUnavailable, ai_service
from ..services.catalogue import CatalogueError, catalogue
from .functional_validation import apply_functional_validation

MAX_QUERY_CHARS = 4000
MAX_CANDIDATES = 32
MAX_COMPONENTS = 12  # Internal safety limit; the model chooses the actual number of parts.
UNSUPPORTED_WORKSPACE_IDS = {"connector-4pin"}

TOKEN_RE = re.compile(r"[a-z0-9]+", re.IGNORECASE)

# Domain synonyms make retrieval less dependent on the exact words used by a user.
# These expand search only; returned IDs must still be present in the real catalogue.
ALIASES: dict[str, tuple[str, ...]] = {
    "distance": ("ultrasonic", "hc-sr04", "sensor-hc-sr04"),
    "parking": ("ultrasonic", "servo", "led", "buzzer"),
    "car park": ("ultrasonic", "servo", "led", "buzzer"),
    "temperature": ("dht22", "thermistor", "sensor-ntc-temperature"),
    "humidity": ("dht22",),
    "weather": ("dht22", "sensor-photoresistor"),
    "motion": ("pir",),
    "movement": ("pir",),
    "light intensity": ("ldr", "photoresistor", "sensor-photoresistor"),
    "darkness": ("ldr", "photoresistor", "sensor-photoresistor"),
    "wifi": ("esp32",),
    "wireless": ("esp32",),
    "bluetooth": ("esp32",),
    "display": ("oled", "lcd", "seven segment"),
    "show the readings": ("display", "oled", "lcd"),
    "show readings": ("display", "oled", "lcd"),
    "screen": ("oled", "lcd"),
    "alarm": ("buzzer", "led"),
    "alert": ("buzzer", "led"),
    "door": ("servo", "relay", "push button"),
    "access control": ("servo", "relay", "push button"),
    "regulated power": ("capacitor", "electrolytic capacitor", "7805"),
    "power section": ("capacitor", "electrolytic capacitor", "7805"),
    "motor": ("motor-dc", "mosfet", "transistor"),
    "speed": ("motor-dc",),
    "brightness": ("ldr", "potentiometer", "led"),
    "manual input": ("push button", "potentiometer"),
    "switch": ("push button", "slide switch"),
    "rgb": ("rgb led",),
}

REQUIREMENTS_SYSTEM = """You are Circuitra's Requirements Analysis Agent for an IoT engineering platform.
Convert the user's natural-language request into a compact, cautious, machine-readable specification.
Return one JSON object only with these fields:
{
  "goal": string,
  "boardPreference": string or null,
  "requiredFunctions": [string],
  "componentHints": [string],
  "optionalComponentHints": [string],
  "constraints": [string],
  "ambiguities": [string],
  "clarificationNeeded": boolean,
  "clarificationQuestion": string or null,
  "clarificationOptions": [{"id": string, "label": string, "description": string, "value": string}]
}
Use natural-language concepts, not invented catalogue IDs. Do not assume a specific board unless requested or clearly required. Keep lists concise (at most 8 items each). If the intent is materially ambiguous and different interpretations would need different components or system architectures, set clarificationNeeded=true and give 2-5 goal-level options. Ask what outcome the user wants, never which components they want. Do not ask just because a minor implementation detail can be safely chosen later. If the request is sufficiently clear, set clarificationNeeded=false and keep clarificationQuestion null and clarificationOptions empty. Do not generate a circuit or code at this stage."""

SELECTION_SYSTEM = """You are Circuitra's Component Selection Agent. Select real parts for an IoT concept using only the exact candidates provided by the backend.
Return one JSON object only:
{
  "selectedComponents": [
    {"componentId": string, "role": string, "required": boolean, "reason": string}
  ],
  "missingRequirements": [string],
  "assumptions": [string],
  "summary": string
}
Rules:
- Every componentId MUST exactly match an ID in availableCandidates. Never invent an ID or part.
- Prefer the minimum sufficient set. Select a controller only when one is necessary or specified.
- Infer components from the goal and required functions; users are not expected to name components.
- Do not invent extra user requirements to justify extra parts. For example, do not add a potentiometer just because a threshold could be adjustable in software.
- Include a physical adjustment control only when the user explicitly asks for a physical/manual control or the required function genuinely needs it.
- Satisfy required functions; include essential passive/support parts when relevant (for example a current-limiting resistor for a discrete LED circuit).
- Respect every explicit exclusion in the user request (for example, "do not add a display").
- Prefer the user's explicitly requested board and parts over alternatives.
- Do not silently substitute a missing required part; put it in missingRequirements.
- Do not assume electrical pin, voltage, power, or simulation compatibility not included in the data.
- Do not make up pin connections. This endpoint selects components only.
- Keep reason concise and technically specific. No Markdown or text outside JSON."""


def _tokens(text: str) -> set[str]:
    return {t.casefold() for t in TOKEN_RE.findall(text or "") if len(t) > 1}


def detect_blocking_ambiguity(query: str) -> dict[str, Any] | None:
    """Return a brief goal-level question when the user's intent has materially different meanings.

    This fast, deterministic guard prevents small local models from guessing a sensor type
    or failing on generic prompts such as "Build a water sensor system". It deliberately
    asks about the outcome, never asks the user to choose the component model.
    """
    text = re.sub(r"\s+", " ", query.casefold()).strip()

    water_markers = (
        "leak", "leakage", "water level", "tank level", "water quality", "water flow",
        "flow meter", "ph level", "ph sensor", "turbidity", "conductivity", "water presence",
        "detect water", "water detected", "flood", "overflow", "rain detection", "water ingress",
    )
    if "water" in text and re.search(r"\b(sensor|sensing|detector|detection|monitor)\b", text):
        if not any(marker in text for marker in water_markers):
            return {
                "question": "What should the water sensor system detect or measure?",
                "reason": "A water sensor can serve different purposes. The goal determines which sensor and supporting parts are appropriate.",
                "options": [
                    {"id": "water_leak", "label": "Water leak / presence detection", "description": "Detect water where it should not be, such as a leaking pipe.", "value": "water leakage or presence detection"},
                    {"id": "water_level", "label": "Water level measurement", "description": "Measure the level in a tank, container, or reservoir.", "value": "water level measurement in a tank or container"},
                    {"id": "water_quality", "label": "Water quality monitoring", "description": "Measure a property such as pH or turbidity, if supported by the catalogue.", "value": "water quality monitoring such as pH or turbidity"},
                    {"id": "water_flow", "label": "Water flow measurement", "description": "Measure how much water is moving through a pipe.", "value": "water flow measurement through a pipe"},
                ],
            }

    # A bare request for a sensor has no measurement target. Explicit sensor domains pass through.
    sensor_terms = re.search(r"\b(sensor|sensing|detector|monitor)\b", text)
    known_targets = (
        "temperature", "humidity", "distance", "ultrasonic", "proximity", "motion", "movement",
        "light", "ldr", "photoresistor", "gas", "smoke", "flame", "soil moisture", "moisture",
        "pressure", "vibration", "sound", "current", "voltage", "water", "rain", "level", "leak",
        "flow", "quality", "ph", "turbidity", "conductivity", "ir sensor", "infrared", "rfid",
    )
    if sensor_terms and not any(target in text for target in known_targets):
        return {
            "question": "What should the system sense or measure?",
            "reason": "Circuitra can choose the components from the goal, but it needs to know what physical property you want to detect.",
            "options": [
                {"id": "temperature_humidity", "label": "Temperature or humidity", "description": "Measure environmental conditions.", "value": "temperature and humidity monitoring"},
                {"id": "distance", "label": "Distance / proximity", "description": "Detect how close an object is.", "value": "distance and proximity measurement"},
                {"id": "motion", "label": "Motion / presence", "description": "Detect movement or a person entering an area.", "value": "motion and presence detection"},
                {"id": "light", "label": "Light level", "description": "Measure brightness or detect darkness.", "value": "ambient light level detection"},
                {"id": "water_leak", "label": "Water leak / presence", "description": "Detect an unwanted water leak.", "value": "water leakage or presence detection"},
            ],
        }
    return None


def _clarification_result(
    query: str,
    board_id: str | None,
    clarification: dict[str, Any],
    *,
    agent_trace: list[dict[str, Any]] | None = None,
    requirements: dict[str, Any] | None = None,
) -> dict[str, Any]:
    question = str(clarification["question"])
    normalized_requirements = requirements or {
        "goal": query[:500],
        "boardPreference": board_id,
        "requiredFunctions": [],
        "componentHints": [],
        "optionalComponentHints": [],
        "constraints": [],
        "ambiguities": [question],
    }
    return {
        "requestId": str(uuid.uuid4()),
        "status": "needs_clarification",
        "model": {"provider": settings.ai_provider, "name": settings.ai_model or None},
        "userQuery": query,
        "requirements": normalized_requirements,
        "clarification": clarification,
        "selectedComponents": [],
        "missingRequirements": [],
        "assumptions": [],
        "summary": "Circuitra needs one detail about the intended outcome before it can select suitable parts.",
        "warnings": ["No components have been selected yet. Choose the intended function to continue."],
        "quality": {
            "pipelineConfidenceHeuristic": 0.0,
            "heuristicDefinition": "No selection was attempted because the request needs clarification; this is not an accuracy score.",
            "retrievedCandidateCount": 0,
            "validatedSelectionCount": 0,
            "rejectedUnknownIdCount": 0,
            "requiredFunctionCount": 0,
            "componentHintCount": 0,
            "empiricalAccuracy": None,
            "accuracyTarget": 0.99,
            "accuracyTargetStatus": "not_yet_measured",
        },
        "agentTrace": agent_trace or [{
            "agent": "ambiguity_detection",
            "type": "deterministic",
            "status": "completed",
            "output": "Asked about the desired outcome before selecting components.",
        }],
        "nextStep": "Choose the intended outcome. Circuitra will then determine suitable catalogue components.",
    }


def _clean_list(value: Any, limit: int = 8) -> list[str]:
    if not isinstance(value, list):
        return []
    result: list[str] = []
    seen: set[str] = set()
    for item in value:
        if not isinstance(item, str):
            continue
        item = item.strip()[:180]
        key = item.casefold()
        if item and key not in seen:
            result.append(item)
            seen.add(key)
        if len(result) >= limit:
            break
    return result


def _clarification_from_analysis(raw: dict[str, Any]) -> dict[str, Any] | None:
    if raw.get("clarificationNeeded") is not True:
        return None
    question = raw.get("clarificationQuestion")
    if not isinstance(question, str) or not question.strip():
        return None
    raw_options = raw.get("clarificationOptions")
    if not isinstance(raw_options, list):
        return None
    options: list[dict[str, str]] = []
    seen: set[str] = set()
    for item in raw_options[:5]:
        if not isinstance(item, dict):
            continue
        option_id = item.get("id")
        label = item.get("label")
        description = item.get("description")
        value = item.get("value")
        if not all(isinstance(v, str) and v.strip() for v in (option_id, label, description, value)):
            continue
        if option_id in seen:
            continue
        seen.add(option_id)
        options.append({
            "id": option_id.strip()[:60],
            "label": label.strip()[:100],
            "description": description.strip()[:200],
            "value": value.strip()[:300],
        })
    if len(options) < 2:
        return None
    return {
        "question": question.strip()[:300],
        "reason": "Different interpretations of this goal would require different engineering designs. Choose the intended outcome so Circuitra can select suitable parts.",
        "options": options,
    }


def _normalise_requirements(raw: dict[str, Any], query: str, requested_board: str | None) -> dict[str, Any]:
    board = raw.get("boardPreference")
    board = board.strip()[:120] if isinstance(board, str) and board.strip() else None
    if requested_board:
        board = requested_board
    return {
        "goal": (raw.get("goal").strip()[:500] if isinstance(raw.get("goal"), str) and raw.get("goal").strip() else query[:500]),
        "boardPreference": board,
        "requiredFunctions": _clean_list(raw.get("requiredFunctions")),
        "componentHints": _clean_list(raw.get("componentHints"), 12),
        "optionalComponentHints": _clean_list(raw.get("optionalComponentHints"), 8),
        "constraints": _clean_list(raw.get("constraints"), 10),
        "ambiguities": _clean_list(raw.get("ambiguities"), 8),
    }


def _search_text(query: str, requirements: dict[str, Any]) -> list[str]:
    texts = [query, requirements["goal"], requirements.get("boardPreference") or ""]
    for key in ("requiredFunctions", "componentHints", "optionalComponentHints", "constraints"):
        texts.extend(requirements.get(key, []))
    combined = " ".join(texts).casefold()
    for phrase, synonyms in ALIASES.items():
        if phrase in combined:
            texts.extend(synonyms)
    return list(dict.fromkeys(t for t in texts if isinstance(t, str) and t.strip()))


def retrieve_candidates(query: str, requirements: dict[str, Any], board_id: str | None = None) -> list[dict[str, Any]]:
    """Multi-query catalogue retrieval; the catalogue, not the LLM, is authoritative."""
    text_queries = _search_text(query, requirements)
    scores: defaultdict[str, float] = defaultdict(float)
    records: dict[str, dict[str, Any]] = {}
    # Run retrieval across the raw ask and each extracted requirement, then merge results.
    for query_index, search_query in enumerate(text_queries):
        try:
            found = catalogue.find_plan_candidates(search_query, limit=MAX_CANDIDATES)
        except CatalogueError:
            raise
        except Exception:
            continue
        for rank, item in enumerate(found):
            component_id = item.get("id")
            if not isinstance(component_id, str):
                continue
            # This MVP may only recommend parts that the current React canvas can render.
            # Imported KiCad symbols and generic connectors will become selectable after a canvas renderer exists.
            if component_id.startswith("kicad:") or component_id in UNSUPPORTED_WORKSPACE_IDS:
                continue
            records[component_id] = item
            scores[component_id] += 1.0 / (1.0 + rank * 0.13) * (1.0 if query_index == 0 else 0.8)

    # A requested board should always be considered, even if a vague query would rank it out.
    if board_id:
        board = catalogue.find_plan_candidates(board_id, limit=8)
        for item in board:
            if item.get("id") == board_id:
                records[board_id] = item
                scores[board_id] += 100.0
        if board_id not in records:
            definition = catalogue.get(board_id)
            if definition:
                records[board_id] = _candidate_from_definition(board_id, definition)
                scores[board_id] += 100.0

    query_words = _tokens(" ".join(text_queries))
    for component_id, item in records.items():
        meta = " ".join(str(item.get(k) or "") for k in ("id", "name", "description", "category", "library"))
        comp_words = _tokens(meta)
        if query_words:
            scores[component_id] += 0.45 * len(query_words & comp_words) / max(1, len(query_words))

    # Explicit user board preference gets priority; otherwise we do not force a board.
    board_pref = str(requirements.get("boardPreference") or "").casefold()
    if board_pref:
        for component_id, item in records.items():
            label = f"{component_id} {item.get('name', '')}".casefold()
            if board_pref in label or any(tok in label for tok in _tokens(board_pref)):
                scores[component_id] += 10.0

    ranked = sorted(records.values(), key=lambda item: (-scores[item.get("id", "")], str(item.get("name", "")).casefold()))
    return ranked[:MAX_CANDIDATES]


def _candidate_from_definition(component_id: str, definition: dict[str, Any]) -> dict[str, Any]:
    pins = definition.get("pins") if isinstance(definition.get("pins"), list) else []
    props = definition.get("properties") if isinstance(definition.get("properties"), list) else []
    return {
        "id": component_id,
        "name": definition.get("name") or component_id,
        "library": "Circuitra Essentials",
        "description": definition.get("description") or "",
        "category": definition.get("category") or "Other",
        "source": "Circuitra Essentials",
        "pins": [{"id": str(p.get("id") or p.get("number")), "number": str(p.get("number") or p.get("id")), "name": str(p.get("name") or p.get("id")), "electricalType": str(p.get("electricalType") or "unspecified")} for p in pins if isinstance(p, dict) and (p.get("id") or p.get("number"))],
        "properties": props[:12],
        "referencePrefix": definition.get("referencePrefix"),
    }


def _validate_selection(raw: dict[str, Any], candidates: list[dict[str, Any]], max_components: int) -> dict[str, Any]:
    by_id = {item["id"]: item for item in candidates if isinstance(item.get("id"), str)}
    selected_raw = raw.get("selectedComponents")
    if not isinstance(selected_raw, list):
        selected_raw = []

    selected: list[dict[str, Any]] = []
    seen: set[str] = set()
    rejected_ids: list[str] = []
    for item in selected_raw[:max_components * 2]:
        if not isinstance(item, dict):
            continue
        component_id = item.get("componentId")
        if not isinstance(component_id, str) or component_id not in by_id:
            if isinstance(component_id, str):
                rejected_ids.append(component_id[:160])
            continue
        if component_id in seen:
            continue
        seen.add(component_id)
        candidate = by_id[component_id]
        reason = item.get("reason")
        if not isinstance(reason, str) or not reason.strip():
            reason = "Selected to support the requested function; confirm suitability during design review."
        selected.append({
            "componentId": component_id,
            "name": candidate.get("name") or component_id,
            "category": candidate.get("category") or "Other",
            "library": candidate.get("library") or candidate.get("source") or "Unknown",
            "role": str(item.get("role") or "Supporting component")[:180],
            "required": bool(item.get("required", True)),
            "reason": reason.strip()[:500],
            "pins": candidate.get("pins", []),
            "properties": candidate.get("properties", []),
        })
        if len(selected) >= max_components:
            break

    missing = _clean_list(raw.get("missingRequirements"), 12)
    assumptions = _clean_list(raw.get("assumptions"), 12)
    summary = raw.get("summary")
    if not isinstance(summary, str) or not summary.strip():
        summary = "Review the proposed component shortlist before turning it into a circuit."
    summary = summary.strip()[:1200]
    warnings: list[str] = [
        "The component IDs were checked against the retrieved catalogue; this is not a 99% accuracy guarantee.",
        "Pin existence is catalogue-backed, but electrical compatibility, voltage/current limits, wiring, and simulation have not been validated.",
        "Only the candidates supplied to the Selection Agent can be selected. A missing catalogue part must be added or manually substituted after review.",
    ]
    if rejected_ids:
        warnings.append(f"Rejected {len(rejected_ids)} proposed item(s) that were not in the retrieved catalogue candidates.")
    if not selected:
        warnings.append("No component was selected with a verifiable catalogue ID. Try a more specific request or broaden the component catalogue.")
    return {
        "selectedComponents": selected,
        "missingRequirements": missing,
        "assumptions": assumptions,
        "summary": summary,
        "rejectedComponentIds": rejected_ids,
        "warnings": warnings,
    }


def _coverage_heuristic(requirements: dict[str, Any], selection: dict[str, Any], candidates: list[dict[str, Any]]) -> dict[str, Any]:
    """A transparent workflow-quality indicator, explicitly not empirical accuracy."""
    selected = selection["selectedComponents"]
    selected_tokens = _tokens(" ".join(f"{x['name']} {x['role']} {x['reason']}" for x in selected))
    target_items = requirements.get("requiredFunctions", []) + requirements.get("componentHints", [])
    covered = 0
    for target in target_items:
        target_tokens = _tokens(target)
        if target_tokens and (target_tokens & selected_tokens):
            covered += 1
    coverage = covered / len(target_items) if target_items else (1.0 if selected else 0.0)
    candidate_ids = {x.get("id") for x in candidates}
    id_integrity = 1.0 if selected and all(x["componentId"] in candidate_ids for x in selected) else 0.0
    missing_penalty = min(0.4, len(selection["missingRequirements"]) * 0.1)
    heuristic = max(0.0, min(1.0, (0.65 * coverage + 0.35 * id_integrity) - missing_penalty))
    return {
        "pipelineConfidenceHeuristic": round(heuristic, 3),
        "heuristicDefinition": "Weighted catalogue-ID integrity and token-level function coverage, minus a missing-requirements penalty; not a calibrated probability or measured accuracy.",
        "retrievedCandidateCount": len(candidates),
        "validatedSelectionCount": len(selected),
        "rejectedUnknownIdCount": len(selection["rejectedComponentIds"]),
        "requiredFunctionCount": len(requirements.get("requiredFunctions", [])),
        "componentHintCount": len(requirements.get("componentHints", [])),
        "empiricalAccuracy": None,
        "accuracyTarget": 0.99,
        "accuracyTargetStatus": "not_yet_measured",
    }


async def select_components_from_query(
    query: str,
    board_id: str | None = None,
    max_components: int = 12,
    clarification_response: str | None = None,
) -> dict[str, Any]:
    query = query.strip()
    if len(query) < 3:
        raise ValueError("Please describe the IoT project you want to build.")
    if len(query) > MAX_QUERY_CHARS:
        raise ValueError(f"The query must be {MAX_QUERY_CHARS} characters or fewer.")
    if clarification_response is not None:
        clarification_response = clarification_response.strip()
        if not clarification_response or len(clarification_response) > 300:
            raise ValueError("The clarification response must contain 1 to 300 characters.")
    else:
        clarification = detect_blocking_ambiguity(query)
        if clarification is not None:
            return _clarification_result(query, board_id, clarification)

    max_components = max(1, min(MAX_COMPONENTS, int(max_components)))
    effective_query = query
    if clarification_response:
        effective_query = f"{query}\nUser clarification: {clarification_response}"
    trace: list[dict[str, Any]] = []

    # Agent 1: convert the user's goal into a normalized requirements record.
    try:
        raw_requirements = await ai_service.generate_json(
            REQUIREMENTS_SYSTEM,
            json.dumps({"userQuery": query, "clarificationResponse": clarification_response, "boardId": board_id}, ensure_ascii=False),
        )
    except AIUnavailable:
        raise
    except Exception as exc:
        raise AIUnavailable(f"Requirements Analysis Agent failed safely: {type(exc).__name__}.") from exc
    trace.append({"agent": "requirements_analysis", "type": "LLM", "status": "completed", "output": "normalized project requirements"})
    if not clarification_response:
        model_clarification = _clarification_from_analysis(raw_requirements)
        if model_clarification is not None:
            trace.append({"agent": "ambiguity_detection", "type": "LLM", "status": "completed", "output": "The goal needs clarification before component selection."})
            draft_requirements = _normalise_requirements(raw_requirements, query, board_id)
            draft_requirements["ambiguities"] = _clean_list(draft_requirements["ambiguities"] + [model_clarification["question"]])
            return _clarification_result(
                query,
                board_id,
                model_clarification,
                agent_trace=trace,
                requirements=draft_requirements,
            )
    requirements = _normalise_requirements(raw_requirements, effective_query, board_id)

    # Agent 2: deterministic, multi-query catalogue retrieval with domain synonyms.
    try:
        candidates = retrieve_candidates(effective_query, requirements, board_id)
    except CatalogueError as exc:
        raise AIUnavailable(str(exc)) from exc
    if not candidates:
        raise AIUnavailable("No catalogue candidates were retrieved. Ensure Circuitra Essentials or an imported KiCad catalogue is available.")
    trace.append({"agent": "catalogue_retrieval", "type": "deterministic", "status": "completed", "candidateCount": len(candidates)})

    # Agent 3: choose a minimal shortlist from real retrieved candidates.
    selector_input = {
        "userQuery": query,
        "clarificationResponse": clarification_response,
        "normalizedRequirements": requirements,
        "maximumComponents": max_components,
        "availableCandidates": [
            {
                "id": item.get("id"),
                "name": item.get("name"),
                "library": item.get("library"),
                # Keep the prompt compact for small local models. Selection needs the
                # catalogue identity and function, not pin tables or editable properties;
                # pins/specifications are attached deterministically after selection.
                "description": str(item.get("description") or "")[:220],
                "category": item.get("category"),
                "source": item.get("source"),
            }
            for item in candidates
        ],
    }
    try:
        raw_selection = await ai_service.generate_json(SELECTION_SYSTEM, json.dumps(selector_input, ensure_ascii=False))
    except AIUnavailable:
        raise
    except Exception as exc:
        raise AIUnavailable(f"Component Selection Agent failed safely: {type(exc).__name__}.") from exc
    trace.append({"agent": "component_selection", "type": "LLM", "status": "completed"})

    # Agent 4: deterministic gate. Invalid IDs are rejected before they can reach UI/circuit state.
    selection = _validate_selection(raw_selection, candidates, max_components)

    if not selection["selectedComponents"]:
        # A single repair attempt can recover malformed/invalid model output, never bypass validation.
        repair_prompt = {
            "originalQuery": query,
            "requirements": requirements,
            "previousOutput": raw_selection,
            "validationErrors": ["The previous output did not contain any selectable component IDs from the allowed candidates."],
            "allowedCandidateIds": [item["id"] for item in candidates],
            "instruction": "Repair the JSON using only allowedCandidateIds. If no suitable component exists, return no selected components and name what is missing.",
        }
        try:
            repaired = await ai_service.generate_json(SELECTION_SYSTEM, json.dumps(repair_prompt, ensure_ascii=False))
            selection = _validate_selection(repaired, candidates, max_components)
            trace.append({"agent": "selection_repair", "type": "LLM", "status": "completed"})
        except AIUnavailable:
            trace.append({"agent": "selection_repair", "type": "LLM", "status": "skipped"})
    # A threshold can normally be configured in firmware. Do not add physical adjustment
    # hardware unless the user's goal explicitly asks for that control.
    user_text = effective_query.casefold()
    asks_for_physical_adjustment = any(term in user_text for term in (
        "potentiometer", "physical knob", "manual knob", "hardware adjustment",
        "physical threshold", "manual threshold", "adjust with a knob", "adjustable hardware",
    ))
    explicitly_excludes_pot = bool(re.search(
        r"(?:do not|don't|without|avoid|no)\s+(?:add\s+)?(?:a\s+)?potentiometer", user_text
    ))
    if not asks_for_physical_adjustment or explicitly_excludes_pot:
        before = len(selection["selectedComponents"])
        selection["selectedComponents"] = [
            item for item in selection["selectedComponents"]
            if item["componentId"].casefold() not in {"potentiometer", "potentiometer-linear"}
            and "potentiometer" not in item["name"].casefold()
        ]
        if len(selection["selectedComponents"]) < before:
            selection["summary"] = selection["summary"].rstrip() + " Physical threshold hardware was omitted because it was not requested; a software threshold can be implemented in firmware."

    trace.append({"agent": "catalogue_validation", "type": "deterministic", "status": "completed", "rejectedUnknownIds": len(selection["rejectedComponentIds"])})

    # Agent 5: deterministic functional suitability checks. A real ID does not mean
    # that the part can perform any role that the model assigns to it.
    selection, functional_validation = apply_functional_validation(
        effective_query,
        requirements,
        selection,
        candidates,
    )
    trace.append({
        "agent": "functional_validation",
        "type": "deterministic",
        "status": "completed",
        "result": functional_validation["status"],
        "issueCount": len(functional_validation["issues"]),
        "rejectedComponentCount": len(functional_validation["rejectedComponents"]),
    })

    if requirements["ambiguities"]:
        selection["warnings"].append("The request has unresolved details; review these ambiguities before committing to a design.")
    if selection["missingRequirements"]:
        selection["warnings"].append("One or more required functions/components may be absent from the current catalogue.")

    return {
        "requestId": str(uuid.uuid4()),
        "status": "needs_review" if (
            selection["missingRequirements"]
            or requirements["ambiguities"]
            or not selection["selectedComponents"]
            or functional_validation["status"] == "incomplete"
        ) else "draft",
        "model": {"provider": settings.ai_provider, "name": settings.ai_model or None},
        "userQuery": query,
        "requirements": requirements,
        "selectedComponents": selection["selectedComponents"],
        "missingRequirements": selection["missingRequirements"],
        "assumptions": selection["assumptions"],
        "summary": selection["summary"],
        "warnings": selection["warnings"],
        "functionalValidation": functional_validation,
        "quality": _coverage_heuristic(requirements, selection, candidates),
        "agentTrace": trace,
        "nextStep": "Review the shortlist and resolve missing requirements before generating connections or firmware.",
    }
