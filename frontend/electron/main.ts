import { app, BrowserWindow, dialog, ipcMain, net, protocol } from "electron";
import type { IpcMainInvokeEvent, OpenDialogOptions } from "electron";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { readFile, stat, writeFile } from "node:fs/promises";

// A secure standard scheme is used in packaged builds so Monaco's bundled
// language workers can run without file:// worker restrictions or remote CDNs.
protocol.registerSchemesAsPrivileged([{
    scheme: "circuitra",
    privileges: {
        standard: true,
        secure: true,
        supportFetchAPI: true,
        corsEnabled: true,
        stream: true,
    },
}]);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const MAX_PROJECT_BYTES = 25 * 1024 * 1024;
const MAX_COMPONENTS = 2_000;
const MAX_WIRES = 10_000;
const MAX_CODE_FILES = 200;
const MAX_CODE_FILE_BYTES = 8 * 1024 * 1024;

let mainWindow: BrowserWindow | null = null;
// A renderer may save directly only to a path that was chosen in a native dialog
// during an open/save operation for this particular webContents instance.
const authorizedProjectPaths = new Map<number, string>();

const projectFilters = [
    { name: "Circuitra Project", extensions: ["circuitra"] },
];

interface CircuitraProject {
    format: "circuitra-project";
    schemaVersion: 1;
    projectName: string;
    savedAt: string;
    workspace: Record<string, unknown> & {
        placedComponents: unknown[];
        openTools: unknown[];
    };
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown, maxLength = 512): value is string {
    return typeof value === "string" && value.trim().length > 0 && value.length <= maxLength;
}

function isFiniteNumber(value: unknown): value is number {
    return typeof value === "number" && Number.isFinite(value) && Math.abs(value) <= 1_000_000;
}

function isStringMap(value: unknown): value is Record<string, string> {
    return isRecord(value) && Object.entries(value).every(([key, item]) =>
        key.length > 0 && key.length <= 160 && typeof item === "string" && item.length <= MAX_CODE_FILE_BYTES,
    );
}

function isPlacedComponent(value: unknown): value is Record<string, unknown> {
    return isRecord(value)
        && isNonEmptyString(value.instanceId, 256)
        && isNonEmptyString(value.componentId, 256)
        && isFiniteNumber(value.x)
        && isFiniteNumber(value.y)
        && isFiniteNumber(value.rotation)
        && isStringMap(value.properties)
        && (value.reference === undefined || value.reference === null || (typeof value.reference === "string" && value.reference.length <= 128));
}

function isEndpoint(value: unknown): value is Record<string, unknown> {
    // Structurally validate endpoint references but preserve dangling component/pin IDs.
    // Circuit connectivity reports dangling wires; opening a project should not discard them.
    return isRecord(value)
        && isNonEmptyString(value.componentInstanceId, 256)
        && isNonEmptyString(value.pinId, 256);
}

function isWire(value: unknown): value is Record<string, unknown> {
    if (!isRecord(value) || !isNonEmptyString(value.id, 256)
        || !isEndpoint(value.from) || !isEndpoint(value.to)) return false;

    if (value.color !== undefined && (typeof value.color !== "string" || value.color.length > 64)) return false;
    if (value.waypoints !== undefined) {
        if (!Array.isArray(value.waypoints) || value.waypoints.length > 10_000) return false;
        if (!value.waypoints.every((point) => isRecord(point) && isFiniteNumber(point.x) && isFiniteNumber(point.y))) return false;
    }
    return true;
}

function isCodeFile(value: unknown): value is Record<string, unknown> {
    if (!isRecord(value)
        || !isNonEmptyString(value.id, 256)
        || !isNonEmptyString(value.name, 512)
        || typeof value.content !== "string"
        || Buffer.byteLength(value.content, "utf8") > MAX_CODE_FILE_BYTES) return false;
    return value.language === "ino" || value.language === "cpp" || value.language === "h" || value.language === "c" || value.language === "txt";
}

/** Validate project structure before passing it from the privileged main process to React. */
function isCircuitraProject(value: unknown): value is CircuitraProject {
    if (!isRecord(value)
        || value.format !== "circuitra-project"
        || value.schemaVersion !== 1
        || !isNonEmptyString(value.projectName, 120)
        || typeof value.savedAt !== "string"
        || !Number.isFinite(Date.parse(value.savedAt))
        || !isRecord(value.workspace)) return false;

    const workspace = value.workspace;
    if (!Array.isArray(workspace.placedComponents)
        || workspace.placedComponents.length > MAX_COMPONENTS
        || !Array.isArray(workspace.openTools)
        || workspace.openTools.length > 32
        || !workspace.openTools.every((tool) => typeof tool === "string" && tool.length <= 80)) return false;

    const components = workspace.placedComponents;
    if (!components.every(isPlacedComponent)) return false;
    const componentIds = new Set(components.map((component) => String((component as Record<string, unknown>).instanceId)));
    if (componentIds.size !== components.length) return false;

    if (workspace.wires !== undefined) {
        if (!Array.isArray(workspace.wires) || workspace.wires.length > MAX_WIRES
            || !workspace.wires.every(isWire)) return false;
        const wireIds = workspace.wires.map((wire) => String((wire as Record<string, unknown>).id));
        if (new Set(wireIds).size !== wireIds.length) return false;
    }

    if (workspace.codeFiles !== undefined) {
        if (!Array.isArray(workspace.codeFiles) || workspace.codeFiles.length > MAX_CODE_FILES
            || !workspace.codeFiles.every(isCodeFile)) return false;
        const fileIds = workspace.codeFiles.map((file) => String((file as Record<string, unknown>).id));
        if (new Set(fileIds).size !== fileIds.length) return false;
    }

    if (workspace.activeTool !== undefined && workspace.activeTool !== null && typeof workspace.activeTool !== "string") return false;
    if (workspace.selectedComponentId !== undefined && workspace.selectedComponentId !== null && typeof workspace.selectedComponentId !== "string") return false;
    if (workspace.activeCodeFileId !== undefined && workspace.activeCodeFileId !== null && typeof workspace.activeCodeFileId !== "string") return false;
    if (workspace.panelOpen !== undefined && typeof workspace.panelOpen !== "boolean") return false;
    if (workspace.panelMinimized !== undefined && typeof workspace.panelMinimized !== "boolean") return false;
    if (workspace.editorMode !== undefined && workspace.editorMode !== "2d" && workspace.editorMode !== "3d") return false;

    if (workspace.selectedBoard !== undefined && workspace.selectedBoard !== null) {
        const board = workspace.selectedBoard;
        if (!isRecord(board) || !isNonEmptyString(board.id, 256)
            || !isNonEmptyString(board.name, 256) || !isNonEmptyString(board.platform, 256)) return false;
    }

    return true;
}

function assertTrustedRenderer(event: IpcMainInvokeEvent): void {
    if (!mainWindow || event.sender !== mainWindow.webContents || event.senderFrame !== event.sender.mainFrame) {
        throw new Error("Rejected IPC request from an untrusted renderer.");
    }

    const frameUrl = event.senderFrame?.url;
    if (!frameUrl) throw new Error("Renderer URL is unavailable.");

    let url: URL;
    try {
        url = new URL(frameUrl);
    } catch {
        throw new Error("Rejected renderer URL.");
    }

    if (app.isPackaged) {
        if (url.protocol === "circuitra:" && url.hostname === "app") return;
        throw new Error("Rejected IPC request outside the Circuitra application.");
    }

    const allowedLoopbackHosts = new Set(["127.0.0.1", "localhost", "[::1]"]);
    const configuredDevUrl = process.env.VITE_DEV_SERVER_URL;
    if (configuredDevUrl) {
        try {
            const devUrl = new URL(configuredDevUrl);
            if (allowedLoopbackHosts.has(url.hostname)
                && url.origin === devUrl.origin
                && (url.protocol === "http:" || url.protocol === "https:")) return;
        } catch {
            // Fall through to the static development build check.
        }
    }

    if (url.protocol === "file:") {
        try {
            const currentFile = path.resolve(fileURLToPath(url));
            const expectedFile = path.resolve(__dirname, "../dist/index.html");
            if (samePath(currentFile, expectedFile)) return;
        } catch {
            // Reject malformed file URLs below.
        }
    }

    throw new Error("Rejected IPC request outside the Circuitra development application.");
}

function pathKey(filePath: string): string {
    const resolved = path.resolve(filePath);
    return process.platform === "win32" ? resolved.toLowerCase() : resolved;
}

function samePath(left: string, right: string): boolean {
    return pathKey(left) === pathKey(right);
}

function safeProjectFilename(projectName: string): string {
    let name = projectName
        .replace(/[<>:"/\\|?*\u0000-\u001f]/g, "-")
        .trim()
        .replace(/[. ]+$/g, "");
    if (!name || /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(name)) name = "Untitled Project";
    return `${name}.circuitra`;
}

async function chooseSavePath(projectName: string): Promise<string | null> {
    const options = {
        title: "Save Circuitra Project",
        defaultPath: safeProjectFilename(projectName),
        filters: projectFilters,
    };
    const result = mainWindow
        ? await dialog.showSaveDialog(mainWindow, options)
        : await dialog.showSaveDialog(options);
    return result.canceled || !result.filePath ? null : result.filePath;
}

function createMainWindow(): void {
    mainWindow = new BrowserWindow({
        width: 1440,
        height: 900,
        minWidth: 1100,
        minHeight: 700,
        title: "Circuitra",
        backgroundColor: "#f5f8fc",
        show: false,
        webPreferences: {
            preload: path.join(__dirname, "preload.cjs"),
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true,
        },
    });

    const currentWindow = mainWindow;
    const windowId = currentWindow.webContents.id;
    currentWindow.once("ready-to-show", () => currentWindow.show());
    currentWindow.on("closed", () => {
        authorizedProjectPaths.delete(windowId);
        if (mainWindow === currentWindow) mainWindow = null;
    });

    const devServerUrl = process.env.VITE_DEV_SERVER_URL;
    if (devServerUrl) {
        void currentWindow.loadURL(devServerUrl);
    } else if (app.isPackaged) {
        void currentWindow.loadURL("circuitra://app/index.html");
    } else {
        void currentWindow.loadFile(path.join(__dirname, "../dist/index.html"));
    }
}

/* Native project open/save. Every request is checked in the main process. */
ipcMain.handle("project:reset-active-path", (event) => {
    assertTrustedRenderer(event);
    authorizedProjectPaths.delete(event.sender.id);
});

ipcMain.handle("project:open", async (event) => {
    assertTrustedRenderer(event);
    const options: OpenDialogOptions = {
        title: "Open Circuitra Project",
        properties: ["openFile"],
        filters: projectFilters,
    };
    const result = mainWindow
        ? await dialog.showOpenDialog(mainWindow, options)
        : await dialog.showOpenDialog(options);

    if (result.canceled || result.filePaths.length === 0) return { canceled: true };

    const filePath = result.filePaths[0];
    const fileInfo = await stat(filePath);
    if (!fileInfo.isFile() || fileInfo.size > MAX_PROJECT_BYTES) {
        throw new Error("The selected Circuitra project is too large or is not a regular file (maximum 25 MB).");
    }

    const fileContent = await readFile(filePath, "utf8");
    let parsed: unknown;
    try {
        parsed = JSON.parse(fileContent);
    } catch {
        throw new Error("The selected file is not valid JSON. Choose a valid .circuitra project file.");
    }

    if (!isCircuitraProject(parsed)) {
        throw new Error("This file is not a valid Circuitra project or contains invalid component, wire, or code-file data.");
    }

    authorizedProjectPaths.set(event.sender.id, filePath);
    return { canceled: false, filePath, project: parsed };
});

ipcMain.handle("project:save", async (event, request: unknown) => {
    assertTrustedRenderer(event);
    if (!isRecord(request)) throw new Error("Invalid project save request.");
    const project = request.project;
    if (!isCircuitraProject(project)) throw new Error("Cannot save an invalid Circuitra project.");

    const requestedPath = typeof request.filePath === "string" ? request.filePath : null;
    const authorizedPath = authorizedProjectPaths.get(event.sender.id) ?? null;
    // Never trust an arbitrary path supplied by the renderer. A direct save is allowed
    // only to a path previously selected by a native dialog for this app session.
    let filePath = requestedPath && authorizedPath && samePath(requestedPath, authorizedPath)
        ? authorizedPath
        : null;

    if (!filePath) filePath = await chooseSavePath(project.projectName);
    if (!filePath) return { canceled: true };

    if (path.extname(filePath).toLowerCase() !== ".circuitra") filePath += ".circuitra";
    const serializedProject = JSON.stringify(project, null, 2);
    if (Buffer.byteLength(serializedProject, "utf8") > MAX_PROJECT_BYTES) {
        throw new Error("This project exceeds the 25 MB save limit.");
    }
    await writeFile(filePath, serializedProject, { encoding: "utf8", flag: "w" });
    authorizedProjectPaths.set(event.sender.id, filePath);
    return { canceled: false, filePath };
});

/* Electron lifecycle and the packaged renderer's restricted application protocol. */
app.whenReady().then(() => {
    app.setAppUserModelId("com.circuitra.desktop");

    protocol.handle("circuitra", async (request) => {
        let url: URL;
        let relativePath: string;
        try {
            url = new URL(request.url);
            if (url.protocol !== "circuitra:" || url.hostname !== "app") {
                return new Response("Forbidden", { status: 403 });
            }
            relativePath = decodeURIComponent(url.pathname).replace(/^\/+/, "");
        } catch {
            return new Response("Invalid URL", { status: 400 });
        }
        if (!relativePath) relativePath = "index.html";

        const distRoot = path.resolve(app.getAppPath(), "dist");
        const targetPath = path.resolve(distRoot, relativePath);
        if (targetPath !== distRoot && !targetPath.startsWith(`${distRoot}${path.sep}`)) {
            return new Response("Forbidden", { status: 403 });
        }

        try {
            const fileInfo = await stat(targetPath);
            if (!fileInfo.isFile()) return new Response("Not found", { status: 404 });
        } catch {
            return new Response("Not found", { status: 404 });
        }

        return net.fetch(pathToFileURL(targetPath).toString());
    });

    createMainWindow();
    app.on("activate", () => {
        if (BrowserWindow.getAllWindows().length === 0) createMainWindow();
    });
});

app.on("window-all-closed", () => {
    if (process.platform !== "darwin") app.quit();
});
