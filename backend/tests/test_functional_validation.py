from __future__ import annotations

from backend.app.agents.functional_validation import apply_functional_validation


def _selected(component_id: str, name: str, role: str, reason: str = "Selected for the requested design.") -> dict:
    return {
        "componentId": component_id,
        "name": name,
        "role": role,
        "reason": reason,
        "required": True,
        "pins": [],
        "properties": [],
    }


def test_watering_rejects_dht22_mislabelled_as_soil_moisture_and_marks_design_incomplete():
    query = "Build an automatic plant watering system"
    requirements = {"goal": query, "requiredFunctions": ["monitor soil moisture", "water plant"], "componentHints": []}
    candidates = [
        {"id": "board-arduino-uno", "name": "Arduino Uno R3", "description": "Microcontroller board", "category": "Boards"},
        {"id": "sensor-dht22", "name": "DHT22 Temperature & Humidity", "description": "Digital temperature and humidity sensor module", "category": "Sensors"},
        {"id": "mosfet-n-channel", "name": "N-Channel MOSFET", "description": "Switching component; select a suitable part for the load", "category": "Other"},
        {"id": "resistor", "name": "Resistor", "description": "Passive component", "category": "Passive"},
        {"id": "battery-9v", "name": "9V Battery", "description": "Battery power source", "category": "Power"},
        {"id": "power-regulator-7805", "name": "5V Voltage Regulator", "description": "Linear voltage regulator", "category": "Power"},
    ]
    selection = {
        "selectedComponents": [
            _selected("board-arduino-uno", "Arduino Uno R3", "Microcontroller"),
            _selected("sensor-dht22", "DHT22 Temperature & Humidity", "Soil Moisture Sensor", "Selected as a soil-moisture sensing component."),
            _selected("mosfet-n-channel", "N-Channel MOSFET", "Water Pump Driver", "Switches the external water pump."),
            _selected("resistor", "Resistor", "Current Limiting", "Limits current for the MOSFET gate."),
            _selected("battery-9v", "9V Battery", "Power Supply"),
            _selected("power-regulator-7805", "5V Voltage Regulator", "Voltage Regulation"),
        ],
        "missingRequirements": ["Water pump or solenoid valve (physical load not in candidate list)"],
        "warnings": [],
        "assumptions": [],
        "summary": "Selected watering components.",
        "rejectedComponentIds": [],
    }

    result, report = apply_functional_validation(query, requirements, selection, candidates)
    ids = {item["componentId"] for item in result["selectedComponents"]}

    assert "sensor-dht22" not in ids
    assert "mosfet-n-channel" not in ids
    assert "resistor" not in ids
    assert "board-arduino-uno" in ids
    assert report["status"] == "incomplete"
    assert report["passed"] is False
    assert {item["capability"] for item in report["requiredCapabilities"] if not item["satisfied"]} == {
        "soil_moisture_sensing", "water_delivery"
    }
    assert any(item["code"] == "component_capability_mismatch" for item in report["issues"])
    assert any("DHT22" in item["reason"] for item in report["rejectedComponents"])
    assert any("soil-moisture sensor" in item.lower() for item in result["missingRequirements"])
    assert any("water pump" in item.lower() for item in result["missingRequirements"])


def test_catalogue_verified_soil_sensor_and_water_pump_satisfy_required_capabilities():
    query = "Build an automatic plant watering system"
    requirements = {"goal": query, "requiredFunctions": [], "componentHints": []}
    candidates = [
        {"id": "board-esp32-devkit", "name": "ESP32 DevKit", "description": "Controller board", "category": "Boards"},
        {"id": "sensor-capacitive-soil-moisture", "name": "Capacitive Soil Moisture Sensor", "description": "Measures soil moisture content", "category": "Sensors"},
        {"id": "actuator-water-pump", "name": "DC Water Pump", "description": "Small water pump for irrigation", "category": "Actuators"},
    ]
    selection = {
        "selectedComponents": [
            _selected("board-esp32-devkit", "ESP32 DevKit", "Controller"),
            _selected("sensor-capacitive-soil-moisture", "Capacitive Soil Moisture Sensor", "Soil moisture sensor"),
            _selected("actuator-water-pump", "DC Water Pump", "Water pump"),
        ],
        "missingRequirements": [],
        "warnings": [],
        "assumptions": [],
        "summary": "Draft watering system.",
        "rejectedComponentIds": [],
    }

    result, report = apply_functional_validation(query, requirements, selection, candidates)
    assert report["status"] == "passed"
    assert report["passed"] is True
    assert all(item["satisfied"] for item in report["requiredCapabilities"])
    assert len(result["selectedComponents"]) == 3
    assert result["missingRequirements"] == []


def test_generic_dc_motor_does_not_count_as_water_pump():
    query = "Build an automatic plant watering system"
    requirements = {"goal": query, "requiredFunctions": [], "componentHints": []}
    candidates = [
        {"id": "board-arduino-uno", "name": "Arduino Uno R3", "description": "Microcontroller board", "category": "Boards"},
        {"id": "sensor-capacitive-soil-moisture", "name": "Capacitive Soil Moisture Sensor", "description": "Measures soil moisture", "category": "Sensors"},
        {"id": "motor-dc", "name": "DC Motor", "description": "Use a motor driver; generic DC motor", "category": "Actuators"},
    ]
    selection = {
        "selectedComponents": [
            _selected("board-arduino-uno", "Arduino Uno R3", "Controller"),
            _selected("sensor-capacitive-soil-moisture", "Capacitive Soil Moisture Sensor", "Soil moisture sensor"),
            _selected("motor-dc", "DC Motor", "Water Pump", "Generic motor intended as pump substitute."),
        ],
        "missingRequirements": [], "warnings": [], "assumptions": [],
        "summary": "Draft watering system.", "rejectedComponentIds": [],
    }

    result, report = apply_functional_validation(query, requirements, selection, candidates)
    assert "motor-dc" not in {item["componentId"] for item in result["selectedComponents"]}
    assert report["status"] == "incomplete"
    assert any(item["code"] == "component_capability_mismatch" for item in report["issues"])
    assert any(item["capability"] == "water_delivery" and not item["satisfied"] for item in report["requiredCapabilities"])


def test_unmatched_goal_does_not_claim_full_functional_validation():
    query = "Build an ESP32 distance monitor"
    requirements = {"goal": query, "requiredFunctions": ["measure distance"], "componentHints": ["ultrasonic sensor"]}
    selection = {
        "selectedComponents": [_selected("sensor-hc-sr04", "HC-SR04 Ultrasonic Sensor", "Distance sensor")],
        "missingRequirements": [], "warnings": [], "assumptions": [],
        "summary": "Draft distance monitor.", "rejectedComponentIds": [],
    }
    candidates = [
        {"id": "sensor-hc-sr04", "name": "HC-SR04 Ultrasonic Sensor", "description": "Measures distance", "category": "Sensors"},
    ]

    result, report = apply_functional_validation(query, requirements, selection, candidates)
    assert report["status"] == "not_applicable"
    assert report["passed"] is None
    assert result["selectedComponents"] == selection["selectedComponents"]


def test_orchestrator_includes_functional_validation_in_final_result(monkeypatch):
    import asyncio
    import json
    from app.agents import orchestrator
    from app.services import ai as ai_module

    query = "Build an automatic plant watering system"
    candidates = [
        {"id": "board-arduino-uno", "name": "Arduino Uno R3", "description": "ATmega328P controller board", "category": "Boards", "library": "Circuitra Essentials"},
        {"id": "sensor-dht22", "name": "DHT22 Temperature & Humidity", "description": "Digital temperature and humidity sensor module", "category": "Sensors", "library": "Circuitra Essentials"},
        {"id": "mosfet-n-channel", "name": "N-Channel MOSFET", "description": "Choose a logic-level part suitable for the load", "category": "Other", "library": "Circuitra Essentials"},
        {"id": "resistor", "name": "Resistor", "description": "Passive component", "category": "Passive", "library": "Circuitra Essentials"},
        {"id": "battery-9v", "name": "9V Battery", "description": "Battery source", "category": "Power", "library": "Circuitra Essentials"},
        {"id": "power-regulator-7805", "name": "5V Voltage Regulator", "description": "Linear regulator", "category": "Power", "library": "Circuitra Essentials"},
    ]
    monkeypatch.setattr(orchestrator, "retrieve_candidates", lambda *args, **kwargs: candidates)

    async def fake_generate_json(system_prompt: str, user_prompt: str):
        if "Requirements Analysis Agent" in system_prompt:
            return {
                "goal": query,
                "boardPreference": "Arduino Uno",
                "requiredFunctions": ["monitor soil moisture", "deliver water when soil is dry"],
                "componentHints": [],
                "optionalComponentHints": [],
                "constraints": ["simple threshold-based operation"],
                "ambiguities": [],
            }
        payload = json.loads(user_prompt)
        allowed = {item["id"] for item in payload["availableCandidates"]}
        assert {"sensor-dht22", "board-arduino-uno", "mosfet-n-channel"} <= allowed
        return {
            "selectedComponents": [
                {"componentId": "board-arduino-uno", "role": "Microcontroller", "required": True, "reason": "Runs the control logic."},
                {"componentId": "sensor-dht22", "role": "Soil Moisture Sensor", "required": True, "reason": "Selected as moisture sensing component."},
                {"componentId": "mosfet-n-channel", "role": "Water Pump Driver", "required": True, "reason": "Switches the external water pump."},
                {"componentId": "resistor", "role": "Current Limiting", "required": True, "reason": "Limits current for the MOSFET gate."},
                {"componentId": "battery-9v", "role": "Power Supply", "required": True, "reason": "Supplies power."},
                {"componentId": "power-regulator-7805", "role": "Voltage Regulation", "required": True, "reason": "Provides 5V power."},
            ],
            "missingRequirements": [],
            "assumptions": ["A 9V battery is assumed."],
            "summary": "Selected watering system parts.",
        }

    monkeypatch.setattr(ai_module.ai_service, "generate_json", fake_generate_json)
    result = asyncio.run(orchestrator.select_components_from_query(query))

    selected_ids = {item["componentId"] for item in result["selectedComponents"]}
    assert result["status"] == "needs_review"
    assert "sensor-dht22" not in selected_ids
    assert "mosfet-n-channel" not in selected_ids
    assert "resistor" not in selected_ids
    assert "board-arduino-uno" in selected_ids
    assert result["functionalValidation"]["status"] == "incomplete"
    assert result["functionalValidation"]["passed"] is False
    assert any("soil-moisture sensor" in item.lower() for item in result["missingRequirements"])
    assert any("water pump" in item.lower() for item in result["missingRequirements"])
    assert any(item["agent"] == "functional_validation" for item in result["agentTrace"])


def test_explicit_soil_moisture_goal_requires_verified_sensor_even_without_watering_intent():
    query = "Build a soil moisture sensor system"
    requirements = {"goal": query, "requiredFunctions": ["measure soil moisture"], "componentHints": []}
    candidates = [
        {"id": "board-esp32-devkit", "name": "ESP32 DevKit", "description": "Controller board", "category": "Boards"},
        {"id": "sensor-dht22", "name": "DHT22 Temperature & Humidity", "description": "Digital temperature and humidity sensor module", "category": "Sensors"},
    ]
    selection = {
        "selectedComponents": [
            _selected("board-esp32-devkit", "ESP32 DevKit", "Controller"),
            _selected("sensor-dht22", "DHT22 Temperature & Humidity", "Soil Moisture Sensor"),
        ],
        "missingRequirements": [], "warnings": [], "assumptions": [],
        "summary": "Draft soil moisture sensor.", "rejectedComponentIds": [],
    }

    result, report = apply_functional_validation(query, requirements, selection, candidates)
    assert report["status"] == "incomplete"
    assert "sensor-dht22" not in {item["componentId"] for item in result["selectedComponents"]}
    assert any(item["capability"] == "soil_moisture_sensing" and not item["satisfied"] for item in report["requiredCapabilities"])
    assert any("soil-moisture sensor" in item.lower() for item in result["missingRequirements"])
