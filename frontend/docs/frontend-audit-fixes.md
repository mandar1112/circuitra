# Frontend audit fixes

This pass addresses issues found in the October 2026 frontend review.

- Added `build/circuitra.ico` and its editable `build/circuitra.svg` source for the Windows executable and NSIS installer.
- Added the `prepare:licenses` step before `dist:win`. The NSIS package file allowlist now includes `licenses/**/*`; the script copies available upstream license files and Monaco's third-party notices from installed packages while retaining committed fallbacks.
- Made Interact mode stop before the component-drag handler so clicking controls does not initiate a component move. Native component controls keep their pointer access, and pin overlays remain disabled in Interact mode.
- The component-properties pin indicators now read the canvas's derived connectivity endpoint list, including breadboard-row and rail connections, instead of checking only explicit jumper wires.
- Added detailed `.circuitra` project validation, file-size and object-count limits, sender/frame checks on project IPC, and a renderer-scoped native-dialog path capability. The renderer cannot request arbitrary filesystem writes by passing a path.
- Added a native IPC reset for new projects so a previous project's save path is not retained when starting a new project.
- Updated the Wokwi model coverage table to match the 50 local model mappings.

Simulation code and behavior were not changed. A complete Vite/Electron build could not be run in this environment because the npm dependencies could not be fully installed. Source syntax, package configuration, icon existence, and static Electron-main type checks were run instead; run `npm run build` and `npm run build:electron` on Windows before packaging.
