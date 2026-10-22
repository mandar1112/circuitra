# Circuitra 2D component models

## Visual model strategy

- Supported components render the native custom elements supplied by the locally bundled `@wokwi/elements` package. Circuitra's model registry maps a local component ID to a Wokwi custom-element tag and its displayed dimensions.
- Half-size and full-size breadboards use Circuitra's own 2D model because Wokwi Elements does not provide a breadboard web component. It defines individual hole targets, terminal-row groups, and split power-rail metadata.
- The active component browser only lists parts with a native Wokwi visual or one of Circuitra's breadboards. Unsupported records from older saved projects are shown as unavailable placeholders; Circuitra does not invent replacement artwork or pin coordinates for new wiring.

## Direct interaction

- In **Select**, click a model to select it, drag it to move it, press `R` or use the toolbar to rotate it, and double-click to open its properties.
- In **Wire**, native Wokwi `pinInfo` coordinates (or Circuitra breadboard hole coordinates) define pin hit targets. Select a source target and destination target to draw a wire between those locations.
- In **Interact**, pointer input passes through to supported Wokwi controls, such as pushbuttons where the underlying element implements interaction.

## Scope

Wokwi Elements provides visual web components and pin coordinates; it is not the simulation engine. Circuitra maintains its local stable part IDs, explicit wire graph, and breadboard net metadata. Pin mapping, internal connections, voltage compatibility, and exact board revisions should be verified separately before hardware deployment. Simulation behavior remains unchanged by this visual-library refactor.

## Licensing

`@wokwi/elements` is MIT-licensed. Keep the required license and copyright notice when redistributing the app. Circuitra's breadboard model is original to this project. Any third-party visual assets added in the future need their source and license recorded before they are shipped.
