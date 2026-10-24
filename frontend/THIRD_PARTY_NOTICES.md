# Third-party notices

Circuitra bundles third-party libraries for the Windows desktop application. The full license texts and notices that are committed or collected during the installer build are placed in the `licenses/` directory and included in the packaged application. Preserve that directory and this notice when redistributing Circuitra.

## Wokwi Elements

- Package: `@wokwi/elements`
- Version requested by this project: `1.9.2`
- Source: https://github.com/wokwi/wokwi-elements
- License: MIT
- Use in Circuitra: locally bundled 2D hardware visual web components and native pin-coordinate metadata. The package supplies presentation components only; Circuitra implements circuit interaction and electrical connectivity.
- Full text: `licenses/WOKWI_ELEMENTS_LICENSE.txt`.

## Monaco Editor

- Packages: `monaco-editor`, `@monaco-editor/react`
- Source: https://github.com/microsoft/monaco-editor and https://github.com/suren-atoyan/monaco-react
- License: MIT
- Full texts: `licenses/MONACO_EDITOR_LICENSE.txt` and `licenses/MONACO_REACT_LICENSE.txt`. Monaco's bundled dependency notices are collected as `licenses/MONACO_THIRD_PARTY_NOTICES.txt` during installer preparation. The installer preparation step requires that file from the installed Monaco package.

## Other runtime packages

The installer preparation script also copies available license files for React, React DOM, Lucide React and Electron into `licenses/`. Keep those files with the application distribution.
