# Circuitra Desktop — Wokwi-only frontend

Circuitra is a Windows desktop frontend for building 2D IoT circuits and editing firmware projects. This package contains the React/Vite interface, Electron desktop host, Monaco editor, and local Wokwi-based component visuals. It does not contain a separate application backend or call a backend service.

## Included

- React + Vite + TypeScript frontend inside Electron.
- Monaco firmware editor with locally bundled editor and language workers.
- `@wokwi/elements` visuals for the supported boards and components, plus Circuitra's custom 2D breadboard.
- Local component metadata with stable IDs, pins, properties, and known internal pin groups.
- Interactive 2D placement, rotation, pin selection, jumper-wire editing, breadboard hole/rail connectivity, and local netlist export.
- Project file open/save through Electron's secure native file-dialog bridge.
- An AI workspace presentation panel. It intentionally has no HTTP client, model calls, API URL, or fake AI result until a separate service is implemented.
- The existing Simulation workspace UI is retained and its implementation is not changed by this cleanup.

## Not included in this frontend package

- An AI or general-purpose API service.
- Firmware compilation, Arduino CLI, serial-port access, or hardware flashing services.
- Remote AI prompts, credentials, or HTTP endpoints.

These can be built as separate services later and connected through a deliberately designed interface. The Electron main/preload files remain because they provide the native desktop window, secure app protocol, and project open/save operations; they are not a standalone web/API backend.

## Requirements

- Node.js 22+ recommended
- npm

## Development

From the `frontend` directory:

```powershell
npm install
npm run dev
```

In a second PowerShell window:

```powershell
npm run electron:dev
```

`electron:dev` compiles the Electron main and preload scripts before opening the Vite development server.

## Production build and Windows installer

```powershell
npm run build
npm run build:electron
npm run dist:win
```

The NSIS installer is written to `release/`.

## Component coverage

The component browser lists only parts mapped to locally bundled Wokwi visual components, plus Circuitra's custom 2D breadboards. This is the explicit registry in `src/components/circuit/WokwiModel.tsx` and the local metadata in `src/data/componentLibrary.ts`. The registry does not claim to contain every component available in the wider Wokwi simulator ecosystem. See `docs/wokwi-model-coverage.md`.

## Licensing

`@wokwi/elements` is MIT-licensed and bundled locally. Keep its license/copyright notice with redistributed builds. Monaco Editor has its own license notices. See `THIRD_PARTY_NOTICES.md`.
