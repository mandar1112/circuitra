
import { app, BrowserWindow, dialog, ipcMain, net, protocol } from "electron";
import type { OpenDialogOptions } from "electron";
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

let mainWindow: BrowserWindow | null = null;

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

function isCircuitraProject(value: unknown): value is CircuitraProject {
    if (!isRecord(value)) return false;

    if (
        value.format !== "circuitra-project" ||
        value.schemaVersion !== 1 ||
        typeof value.projectName !== "string" ||
        typeof value.savedAt !== "string" ||
        !isRecord(value.workspace)
    ) {
        return false;
    }

    return Array.isArray(value.workspace.placedComponents) &&
        Array.isArray(value.workspace.openTools);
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

    mainWindow.once("ready-to-show", () => {
        mainWindow?.show();
    });

    mainWindow.on("closed", () => {
        mainWindow = null;
    });

    const devServerUrl = process.env.VITE_DEV_SERVER_URL;

    if (devServerUrl) {
        void mainWindow.loadURL(devServerUrl);
    } else if (app.isPackaged) {
        // Electron's standard, secure app protocol supports same-origin workers
        // without weakening webSecurity or loading Monaco from a CDN.
        void mainWindow.loadURL("circuitra://app/index.html");
    } else {
        void mainWindow.loadFile(
            path.join(__dirname, "../dist/index.html"),
        );
    }
}

/*  Project Save / Open  */

ipcMain.handle("project:open", async () => {
    const options: OpenDialogOptions = {
        title: "Open Circuitra Project",
        properties: ["openFile"],
        filters: projectFilters,
    };

    const result = mainWindow
        ? await dialog.showOpenDialog(mainWindow, options)
        : await dialog.showOpenDialog(options);

    if (result.canceled || result.filePaths.length === 0) {
        return { canceled: true };
    }

    const filePath = result.filePaths[0];
    const fileContent = await readFile(filePath, "utf8");
    const project: unknown = JSON.parse(fileContent);

    if (!isCircuitraProject(project)) {
        throw new Error("This file is not a valid Circuitra project.");
    }

    return {
        canceled: false,
        filePath,
        project,
    };
});

ipcMain.handle("project:save", async (_event, request: unknown) => {
    if (!isRecord(request)) {
        throw new Error("Invalid project save request.");
    }

    const project = request.project;

    if (!isCircuitraProject(project)) {
        throw new Error("Cannot save an invalid Circuitra project.");
    }

    let filePath = typeof request.filePath === "string"
        ? request.filePath
        : null;

    if (!filePath) {
        const options = {
            title: "Save Circuitra Project",
            defaultPath: `${project.projectName}.circuitra`,
            filters: projectFilters,
        };

        const result = mainWindow
            ? await dialog.showSaveDialog(mainWindow, options)
            : await dialog.showSaveDialog(options);

        if (result.canceled || !result.filePath) {
            return { canceled: true };
        }

        filePath = result.filePath;
    }

    if (path.extname(filePath).toLowerCase() !== ".circuitra") {
        filePath += ".circuitra";
    }

    await writeFile(
        filePath,
        JSON.stringify(project, null, 2),
        "utf8",
    );

    return {
        canceled: false,
        filePath,
    };
});

/*  Electron Lifecycle  */

app.whenReady().then(() => {
    app.setAppUserModelId("com.circuitra.desktop");

    protocol.handle("circuitra", async (request) => {
        let relativePath: string;
        try {
            relativePath = decodeURIComponent(new URL(request.url).pathname).replace(/^\/+/, "");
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
        if (BrowserWindow.getAllWindows().length === 0) {
            createMainWindow();
        }
    });
});

app.on("window-all-closed", () => {
    if (process.platform !== "darwin") {
        app.quit();
    }
});
