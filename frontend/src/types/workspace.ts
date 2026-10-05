
export type WorkspaceTool = 'project' | 'components' | 'code' | "simulation" | "ai" | "hardware" | 'console'


export interface Board {
    id: string;
    name: string;
    platform: string;
}


export interface WorkspaceState {
    activeTool: WorkspaceTool | null;
    openTools: WorkspaceTool[];
    panelOpen: boolean;
    panelMinimized: boolean;
    selectedBoard: Board | null;
}
