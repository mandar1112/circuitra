import type { WorkspaceState } from './workspace';

declare global {
    interface CircuitraProject {
        format: 'circuitra-project';
        schemaVersion: 1;
        projectName: string;
        savedAt: string;
        workspace: WorkspaceState;
    }

    interface Window {
        circuitra: {
            resetProjectPath: () => Promise<void>;
            openProject: () => Promise<
                { canceled: true }
                | { canceled: false; filePath: string; project: CircuitraProject }
            >;
            saveProject: (request: { filePath: string | null; project: CircuitraProject }) => Promise<
                { canceled: true } | { canceled: false; filePath: string }
            >;
        };
    }
}

export {};
