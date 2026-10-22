# Direct 2D component interaction

Circuitra renders supported parts using the locally bundled `@wokwi/elements` web components. Native `pinInfo` coordinates are used to place interactive pin targets and draw wires. Circuitra's own 2D breadboard provides a hole grid and terminal/power-rail connectivity.

## Interactions

- Component browser lists only models supported by the Wokwi model registry and Circuitra's own 2D breadboard.
- Supported hardware renders as a model on the canvas rather than a generic white card.
- Click a model to select it; drag it to move it; use the rotation tool / keyboard shortcut to rotate it.
- Use Wire mode and select native pins to create pin-to-pin wiring. Wires are stored using stable Circuitra instance and pin IDs.
- Existing saved projects can retain unsupported legacy records for compatibility, but those parts are not offered for new placement.

## Current limits

- `@wokwi/elements` supplies visual web components and pin coordinates; it does not perform circuit simulation. Existing simulation behavior is left unchanged.
- Circuitra owns the 2D breadboard layout and net connectivity. Pin labels, physical coordinates and internal component connections should be verified for each supported part/version before real hardware deployment.
- Exact behavior for physical control elements depends on whether the selected Wokwi web component exposes interactive controls.

## Development

Install with `npm install`, then run `npm run build` and `npm run build:electron`.
