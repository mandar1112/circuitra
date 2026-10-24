# Circuitra AI circuit-planning API contract

The frontend can display live agent activity, selected catalogue components, and proposed pin-to-pin wiring. The uploaded frontend/Electron code does not contain the AI planning backend or model connection yet; the backend endpoint described below must be implemented separately.

## Endpoint

`POST /api/ai/circuit-plan`

Set `VITE_CIRCUITRA_API_URL` to the backend origin for a packaged Electron build. During Vite development, `/api` is proxied to `CIRCUITRA_API_URL` (default `http://127.0.0.1:8000`). The API must return component IDs found by Circuitra's catalogue API, not arbitrary labels.

Request:

```json
{
  "prompt": "Build an ESP32-based distance monitor",
  "stream": true,
  "outputMode": "2d"
}
```

## Streaming response (recommended)

Return `Content-Type: application/x-ndjson` or `text/event-stream`. Send one JSON object per line (NDJSON) or `data: <JSON>` lines (SSE). The UI renders each status, component selection, and proposed wire when that event arrives.

```json
{"type":"status","stage":"requirements","message":"Interpreting the requested circuit"}
{"type":"status","stage":"catalogue","message":"Searching the available component catalogue"}
{"type":"component_selected","componentKey":"controller","componentId":"kicad:MCU_Module:ESP32-WROOM-32","name":"ESP32-WROOM-32","library":"MCU_Module","reference":"U1","reason":"Selected as the main controller","placement":{"x":140,"y":110,"rotation":0}}
{"type":"component_selected","componentKey":"sensor","componentId":"kicad:Sensor:Ultrasonic","name":"Ultrasonic sensor","library":"Sensor","reference":"U2","reason":"Measures distance","placement":{"x":400,"y":110,"rotation":0}}
{"type":"connection_proposed","from":{"componentKey":"controller","pinId":"pin-id-from-catalogue"},"to":{"componentKey":"sensor","pinId":"pin-id-from-catalogue"},"reason":"Example connection description"}
{"type":"plan_complete","summary":"Review the components and proposed connections before simulation."}
```

The component IDs and pin IDs above are illustrative placeholders for the schema only; the backend must use IDs and pins verified against the actual catalogue. `componentKey` is an AI-plan-local unique key used to bind proposed connections to newly added component instances. If the backend emits placement coordinates, those values are 2D canvas CSS pixels; omit placement to let Circuitra arrange new components automatically.

The frontend supports these event types:

- `status`: `{ "type": "status", "stage": "catalogue", "message": "..." }`
- `component_selected`: requires `componentKey` and `componentId`; optionally includes `name`, `library`, `reference`, `reason`, `placement: {x, y, rotation}`, and `properties`.
- `connection_proposed`: requires `from` and `to`, each containing a plan-local `componentKey` and the exact catalogue `pinId`.
- `plan_complete`: optional `summary`.
- `error`: `{ "type": "error", "message": "..." }`.

## Non-streaming response

A JSON response is also accepted:

```json
{
  "summary": "Selected catalogue parts for the requested circuit.",
  "selectedComponents": [
    {
      "componentKey": "resistor-1",
      "componentId": "kicad:Device:R",
      "name": "Resistor",
      "library": "Device",
      "reference": "R1",
      "reason": "Current limiting",
      "placement": { "x": 160, "y": 120, "rotation": 0 }
    }
  ],
  "connections": [
    {
      "from": { "componentKey": "resistor-1", "pinId": "1" },
      "to": { "componentKey": "led-1", "pinId": "A" },
      "reason": "Series connection"
    }
  ]
}
```

Do not present an AI plan as electrically validated unless the backend has actually checked compatibility and connections. A proposed connection is accepted by the frontend only if both selected component instances exist and the named pins are found in their catalogue definitions. Skipped connections are reported to the user. Planning and visual selection are not substitutes for electrical-rule checks, simulation, or firmware compilation.
