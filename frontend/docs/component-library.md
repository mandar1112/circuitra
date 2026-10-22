# Circuitra component library

- The active component library is the locally bundled `@wokwi/elements` package plus Circuitra's custom 2D breadboard models.
- New component placements are limited to IDs registered in the local Wokwi visual map or the custom `breadboard-half` / `breadboard-full` definitions.
- Component metadata is stored locally in `src/data/componentLibrary.ts`. It defines stable IDs, categories, pins, property defaults, and any known internal pin groups. Wokwi Elements supplies web-component visuals and pin metadata where available.
- Older project records that reference unsupported part IDs are preserved when opened, but are not offered for new placements. Replace unsupported components before editing their wiring.
- The 2D visual registry is not a substitute for checking the exact manufacturer's datasheet, board revision, voltage limits, or physical pinout before hardware use.
- Wokwi Elements is a visual component library, not the circuit simulation engine. The existing Simulation workspace behavior is intentionally unchanged.
