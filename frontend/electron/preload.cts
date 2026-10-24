import { contextBridge, ipcRenderer } from "electron";

contextBridge.exposeInMainWorld("circuitra", {
    resetProjectPath: () => ipcRenderer.invoke("project:reset-active-path"),
    openProject: () => ipcRenderer.invoke("project:open"),

    saveProject: (request: {
        filePath: string | null;
        project: unknown;
    }) => ipcRenderer.invoke("project:save", request),
});
