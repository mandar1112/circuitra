
export type WorkspaceTool = 'project' | 'components' | 'code' | "simulation" | "ai" | "hardware" | 'console'


export interface WorkspaceState {
    activeTool: WorkspaceTool | null;
    openTools: WorkspaceTool[];
    panelOpen: boolean;
    panelMinimized: boolean;
}
