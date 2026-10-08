
export type WorkspaceTool = 'project' | 'components' | 'code' | 'simulation' | 'ai' | 'hardware' | 'console';


export interface Board {
    id: string;
    name: string;
    platform: string;
}


export interface PlacedComponent {
    instanceId: string;
    componentId: string;
    x: number;
    y: number;
    rotation: number;
    properties: Record<string, string>;
}


export interface WorkspaceState {
    activeTool: WorkspaceTool | null;
    openTools: WorkspaceTool[];
    panelOpen: boolean;
    panelMinimized: boolean;
    selectedBoard: Board | null;
    placedComponents: PlacedComponent[];
    selectedComponentId: string | null;
}
