from __future__ import annotations

import re
from typing import Any


# These mappings are deliberately explicit. A catalogue ID being valid does not
# prove that the part can perform any arbitrary role assigned to it by an LLM.
ID_CAPABILITIES: dict[str, set[str]] = {
    "board-arduino-uno": {"controller"},
    "board-esp32-devkit": {"controller", "wireless"},
    "board-raspberry-pi-pico": {"controller"},
    "sensor-hc-sr04": {"distance_sensing", "proximity_sensing"},
    "sensor-dht22": {"air_temperature_sensing", "air_humidity_sensing"},
    "sensor-ntc-temperature": {"temperature_sensing"},
    "sensor-pir": {"motion_sensing", "presence_sensing"},
    "sensor-photoresistor": {"light_sensing"},
    "led": {"visual_indication"},
    "rgb-led": {"visual_indication"},
    "buzzer-active": {"audible_indication"},
    "resistor": {"current_limiting", "bias_or_gate_resistance"},
    "potentiometer": {"physical_adjustment"},
    "relay-module": {"load_switching"},
    "mosfet-n-channel": {"load_switching"},
    "transistor-npn": {"load_switching"},
    "motor-dc": {"generic_motor_actuation"},
    "servo-micro": {"position_actuation"},
    "battery-9v": {"power_source"},
    "power-regulator-7805": {"voltage_regulation"},
    # Add a component ID here only after its catalogue metadata/specification
    # confirms the capability. These IDs support future catalogue expansion.
    "sensor-soil-moisture": {"soil_moisture_sensing"},
    "sensor-capacitive-soil-moisture": {"soil_moisture_sensing"},
    "actuator-water-pump": {"water_delivery"},
    "water-pump": {"water_delivery"},
    "pump-water": {"water_delivery"},
    "actuator-solenoid-valve": {"water_delivery"},
    "solenoid-valve-water": {"water_delivery"},
}

WATERING_TERMS = (
    "plant watering",
    "watering system",
    "water plants",
    "water the plant",
    "irrigation",
    "automatic watering",
    "auto watering",
)

ROLE_CAPABILITY_RULES: tuple[tuple[tuple[str, ...], str], ...] = (
    (("soil moisture", "soil-moisture", "soil moisture sensor"), "soil_moisture_sensing"),
    (("water pump", "water-delivery pump", "solenoid valve"), "water_delivery"),
    (("ultrasonic sensor", "distance sensor", "proximity sensor"), "distance_sensing"),
    (("motion sensor", "pir sensor", "presence sensor"), "motion_sensing"),
    (("light sensor", "photoresistor", "ldr sensor"), "light_sensing"),
    (("temperature sensor",), "temperature_sensing"),
    (("humidity sensor",), "air_humidity_sensing"),
)


def _normal(value: Any) -> str:
    return re.sub(r"\s+", " ", str(value or "").casefold()).strip()


def _catalogue_text(component_id: str, candidate: dict[str, Any] | None) -> str:
    candidate = candidate or {}
    return _normal(" ".join(
        str(candidate.get(key) or "")
        for key in ("id", "name", "description", "category", "source", "library")
    ) + " " + component_id)


def component_capabilities(component_id: str, candidate: dict[str, Any] | None = None) -> set[str]:
    """Return capabilities supported by curated IDs or explicit catalogue metadata.

    Free-text inference is intentionally conservative: generic 'moisture' or 'motor'
    wording is not enough to claim soil sensing or water pumping.
    """
    known = set(ID_CAPABILITIES.get(component_id, set()))
    text = _catalogue_text(component_id, candidate)

    if "soil moisture" in text or "soil-moisture" in text or "capacitive soil sensor" in text:
        known.add("soil_moisture_sensing")
    if any(term in text for term in ("water pump", "peristaltic pump", "solenoid valve for water", "water solenoid valve")):
        known.add("water_delivery")
    if component_id.startswith("board-"):
        known.add("controller")
    return known


def _claims_capability(component: dict[str, Any], capability: str) -> bool:
    text = _normal(" ".join((
        str(component.get("role") or ""),
        str(component.get("reason") or ""),
    )))
    for phrases, mapped_capability in ROLE_CAPABILITY_RULES:
        if mapped_capability == capability and any(phrase in text for phrase in phrases):
            return True
    return False


def _unique_append(target: list[str], text: str) -> None:
    if text.casefold() not in {item.casefold() for item in target}:
        target.append(text)


def apply_functional_validation(
    query: str,
    requirements: dict[str, Any],
    selection: dict[str, Any],
    candidates: list[dict[str, Any]],
) -> tuple[dict[str, Any], dict[str, Any]]:
    """Filter known capability/role mismatches and report missing required capabilities.

    This is not full electrical validation. It checks whether a selected catalogue part
    plausibly supports the function assigned to it and whether known core functions have
    a compatible selected component.
    """
    candidate_by_id = {
        str(item.get("id")): item
        for item in candidates
        if isinstance(item, dict) and isinstance(item.get("id"), str)
    }
    normalized_context = _normal(" ".join([
        query,
        str(requirements.get("goal") or ""),
        *[str(x) for x in requirements.get("requiredFunctions", []) if isinstance(x, str)],
        *[str(x) for x in requirements.get("componentHints", []) if isinstance(x, str)],
    ]))
    is_watering = any(term in normalized_context for term in WATERING_TERMS)
    soil_moisture_goal = is_watering or "soil moisture" in normalized_context or "soil-moisture" in normalized_context

    working = dict(selection)
    selected = [dict(item) for item in selection.get("selectedComponents", []) if isinstance(item, dict)]
    issues: list[dict[str, Any]] = []
    rejected: list[dict[str, str]] = []
    required_capabilities: list[dict[str, Any]] = []

    # First reject a part when the model explicitly assigns it a capability that its
    # curated capability list/catalogue metadata does not support.
    filtered: list[dict[str, Any]] = []
    for component in selected:
        component_id = str(component.get("componentId") or "")
        candidate = candidate_by_id.get(component_id, {})
        capabilities = component_capabilities(component_id, candidate)
        claim_failed = False
        claim_to_check: list[str] = []
        for _, capability in ROLE_CAPABILITY_RULES:
            if _claims_capability(component, capability) and capability not in claim_to_check:
                claim_to_check.append(capability)
        for capability in claim_to_check:
            if capability not in capabilities:
                claim_failed = True
                message = _mismatch_message(capability, component, candidate)
                issues.append({
                    "severity": "error",
                    "code": "component_capability_mismatch",
                    "componentId": component_id,
                    "componentName": str(component.get("name") or component_id),
                    "claimedCapability": capability,
                    "message": message,
                })
                rejected.append({
                    "componentId": component_id,
                    "name": str(component.get("name") or component_id),
                    "reason": message,
                })
                if not is_watering:
                    _unique_append(working.setdefault("missingRequirements", []), _missing_for_capability(capability))
                break
        if not claim_failed:
            filtered.append(component)

    selected = filtered

    # A generic DC motor is not a catalogue-verified pump. Do not claim that a watering
    # system is complete merely because a motor and driver were selected.
    if is_watering:
        # If a driver is assigned to a water pump but no supported water-delivery load is
        # available, it is premature to present the driver as part of a complete shortlist.
        has_water_delivery = any(
            "water_delivery" in component_capabilities(
                str(component.get("componentId") or ""),
                candidate_by_id.get(str(component.get("componentId") or "")),
            )
            for component in selected
        )
        if not has_water_delivery:
            kept: list[dict[str, Any]] = []
            for component in selected:
                component_id = str(component.get("componentId") or "")
                role_text = _normal(f"{component.get('role', '')} {component.get('reason', '')}")
                if component_id in {"mosfet-n-channel", "relay-module", "transistor-npn"} and any(
                    term in role_text for term in ("pump", "water delivery", "solenoid valve")
                ):
                    message = "This load driver has no verified water pump or solenoid-valve load to drive because that required actuator is missing from the available catalogue candidates."
                    rejected.append({"componentId": component_id, "name": str(component.get("name") or component_id), "reason": message})
                    issues.append({
                        "severity": "warning",
                        "code": "orphaned_load_driver",
                        "componentId": component_id,
                        "componentName": str(component.get("name") or component_id),
                        "message": message,
                    })
                else:
                    kept.append(component)
            selected = kept

            # If the only reason for a resistor was the now-removed MOSFET gate and
            # there is no LED in the requested/selected design, don't leave it as an
            # unexplained required part in an already incomplete shortlist.
            has_driver_selected = any(
                str(item.get("componentId") or "") in {"mosfet-n-channel", "relay-module", "transistor-npn"}
                for item in selected
            )
            has_led_selected = any(
                str(item.get("componentId") or "") in {"led", "rgb-led"}
                for item in selected
            )
            led_requested = bool(re.search(r"\b(?:led|indicator light|status light)\b", _normal(query)))
            if not has_driver_selected and not has_led_selected and not led_requested:
                kept_without_orphans: list[dict[str, Any]] = []
                for component in selected:
                    component_id = str(component.get("componentId") or "")
                    role_text = _normal(f"{component.get('role', '')} {component.get('reason', '')}")
                    if component_id == "resistor" and any(term in role_text for term in ("mosfet gate", "gate resistor", "gate current")):
                        message = "The resistor was justified only as support for a pump driver that was removed because no verified pump/valve is available, and no LED circuit was requested."
                        rejected.append({"componentId": component_id, "name": str(component.get("name") or component_id), "reason": message})
                        issues.append({
                            "severity": "warning",
                            "code": "orphaned_support_component",
                            "componentId": component_id,
                            "componentName": str(component.get("name") or component_id),
                            "message": message,
                        })
                    else:
                        kept_without_orphans.append(component)
                selected = kept_without_orphans

        has_soil_sensor = any(
            "soil_moisture_sensing" in component_capabilities(
                str(component.get("componentId") or ""),
                candidate_by_id.get(str(component.get("componentId") or "")),
            )
            for component in selected
        )
        has_controller = any(
            "controller" in component_capabilities(
                str(component.get("componentId") or ""),
                candidate_by_id.get(str(component.get("componentId") or "")),
            )
            for component in selected
        )
        has_water_delivery = any(
            "water_delivery" in component_capabilities(
                str(component.get("componentId") or ""),
                candidate_by_id.get(str(component.get("componentId") or "")),
            )
            for component in selected
        )
        required_capabilities.extend([
            {
                "capability": "controller",
                "label": "Controller",
                "satisfied": has_controller,
                "message": "A programmable controller is needed to read moisture and control watering." if not has_controller else "A supported controller is selected.",
            },
            {
                "capability": "soil_moisture_sensing",
                "label": "Soil-moisture sensing",
                "satisfied": has_soil_sensor,
                "message": "No catalogue-verified soil-moisture sensor is selected. DHT22 measures air temperature and humidity, not soil moisture." if not has_soil_sensor else "A supported soil-moisture sensor is selected.",
            },
            {
                "capability": "water_delivery",
                "label": "Water delivery",
                "satisfied": has_water_delivery,
                "message": "No catalogue-verified water pump or solenoid valve is selected; a generic DC motor is not a verified substitute." if not has_water_delivery else "A supported water-delivery actuator is selected.",
            },
        ])
        for item in required_capabilities:
            if not item["satisfied"]:
                _unique_append(working.setdefault("missingRequirements", []), item["message"])
                issues.append({
                    "severity": "error",
                    "code": "required_capability_missing",
                    "capability": item["capability"],
                    "message": item["message"],
                })
    elif soil_moisture_goal:
        has_soil_sensor = any(
            "soil_moisture_sensing" in component_capabilities(
                str(component.get("componentId") or ""),
                candidate_by_id.get(str(component.get("componentId") or "")),
            )
            for component in selected
        )
        soil_message = (
            "No catalogue-verified soil-moisture sensor is selected. A suitable sensor is required; "
            "DHT22 measures air temperature and humidity, not soil moisture."
        )
        required_capabilities.append({
            "capability": "soil_moisture_sensing",
            "label": "Soil-moisture sensing",
            "satisfied": has_soil_sensor,
            "message": "A supported soil-moisture sensor is selected." if has_soil_sensor else soil_message,
        })
        if not has_soil_sensor:
            _unique_append(working.setdefault("missingRequirements", []), soil_message)
            issues.append({
                "severity": "error",
                "code": "required_capability_missing",
                "capability": "soil_moisture_sensing",
                "message": soil_message,
            })

    working["selectedComponents"] = selected
    working["missingRequirements"] = working.get("missingRequirements", [])
    working["warnings"] = list(working.get("warnings", []))
    for issue in issues:
        if issue["message"] not in working["warnings"]:
            working["warnings"].append(issue["message"])

    if soil_moisture_goal:
        has_errors = any(item.get("severity") == "error" for item in issues)
        passed = not has_errors and all(item["satisfied"] for item in required_capabilities)
        report = {
            "status": "passed" if passed else "incomplete",
            "passed": passed,
            "ruleSet": "plant_watering_v1" if is_watering else "soil_moisture_function_v1",
            "scope": "Checks catalogue-backed function suitability and required capability presence. It does not validate pin wiring, voltage/current limits, power sizing, or run a simulation.",
            "requiredCapabilities": required_capabilities,
            "issues": issues,
            "rejectedComponents": rejected,
        }
        if not passed:
            working["summary"] = str(working.get("summary") or "Draft component shortlist.").rstrip() + " Functional validation found missing or unsuitable components; this design is incomplete and must not be treated as build-ready."
    else:
        report = {
            "status": "not_applicable",
            "passed": None,
            "ruleSet": None,
            "scope": "No dedicated deterministic function rule matched this request. Catalogue-ID checks ran, but general functional suitability and electrical compatibility have not been established.",
            "requiredCapabilities": [],
            "issues": [],
            "rejectedComponents": [],
        }

    return working, report


def _missing_for_capability(capability: str) -> str:
    mapping = {
        "soil_moisture_sensing": "A catalogue-verified soil-moisture sensor is required; DHT22 is not a substitute.",
        "water_delivery": "A catalogue-verified water pump or solenoid valve is required.",
        "distance_sensing": "A distance/proximity sensor compatible with the requested function is required.",
        "motion_sensing": "A motion sensor compatible with the requested function is required.",
        "light_sensing": "A light sensor compatible with the requested function is required.",
        "temperature_sensing": "A temperature sensor compatible with the requested function is required.",
        "air_humidity_sensing": "A humidity sensor compatible with the requested function is required.",
    }
    return mapping.get(capability, f"A catalogue component supporting {capability.replace('_', ' ')} is required.")


def _mismatch_message(capability: str, component: dict[str, Any], candidate: dict[str, Any]) -> str:
    component_id = str(component.get("componentId") or "")
    name = str(candidate.get("name") or component.get("name") or component_id)
    if component_id == "sensor-dht22" and capability == "soil_moisture_sensing":
        return "Rejected DHT22 for the soil-moisture role: its catalogue definition identifies it as a temperature-and-humidity sensor, not a soil-moisture sensor."
    if capability == "water_delivery":
        return f"Rejected {name} for the water-delivery role: the catalogue does not identify it as a water pump or water solenoid valve."
    return f"Rejected {name} for the {capability.replace('_', ' ')} role because its curated capabilities/catalogue metadata do not support that function."
