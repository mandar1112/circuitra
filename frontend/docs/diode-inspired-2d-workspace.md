# Circuitra 2D workbench

Circuitra takes general interaction inspiration from browser-based hardware workbenches, while using its own UI and its locally bundled Wokwi Elements models. This is a 2D-only implementation and does not copy another product's branding, source, or proprietary artwork.

## Current 2D interactions

- New projects start with a landscape half-size breadboard. Older projects without a breadboard receive one behind existing parts while their saved records and wires are retained.
- The Circuitra breadboard has individually addressable terminal holes and segmented power rails. Hole/rail net groups are modeled in Circuitra.
- Supported Wokwi parts render directly on the canvas and use native `pinInfo` coordinates. The component browser uses those same model components. Parts without a native model are not shown in the active catalog; old saved entries render as unavailable placeholders with no invented pin positions.
- Small parts can snap to nearby breadboard holes when native pin data is available. Development boards and the breadboard itself are not treated as small insertable parts.
- Wire mode exposes pin and hole hit targets. Wires use stable instance/pin endpoints, configurable colors, and can be selected or deleted.
- Interact mode passes input to supported native Wokwi controls.

## Scope and known limits

- Circuitra stays 2D; no 3D renderer, GLB model, or 3D switch is included.
- Circuitra's explicit wire/net model is separate from the simulation system. This work does not alter Simulation behavior or claim to implement an electrical simulator.
- Firmware compilation, hardware upload, and AI circuit planning are not implemented in this frontend-only package.
- Wokwi Elements assets are bundled locally through npm, with the upstream MIT license captured in `THIRD_PARTY_NOTICES.md`.
