
import type { ComponentInstance, ComponentPoint } from './component';

export type WorkspaceTool =
    'project'
    | 'components'
    | 'code'
    | 'simulation'
    | 'ai'
    | 'hardware'
    | 'console';

export interface Board {
    id: string;
    name: string;
    platform: string;
}

export type PlacedComponent = ComponentInstance;

export interface CircuitWireEndpoint {
    componentInstanceId: string;
    pinId: string;
}

export interface CircuitWire {
    id: string;
    from: CircuitWireEndpoint;
    to: CircuitWireEndpoint;
    waypoints?: ComponentPoint[];
    /** Jumper wire insulation color for the 2D breadboard view. */
    color?: string;
}

export type CircuitEditorMode = '2d' | '3d';

export type WorkspaceCodeLanguage = 'ino' | 'cpp' | 'h' | 'c' | 'txt';

export interface WorkspaceCodeFile {
    id: string;
    name: string;
    language: WorkspaceCodeLanguage;
    content: string;
}

export interface WorkspaceState {
    /** Renderer preference; optional so projects saved before mode switching still open. */
    editorMode?: CircuitEditorMode;
    activeTool: WorkspaceTool | null;
    openTools: WorkspaceTool[];
    panelOpen: boolean;
    panelMinimized: boolean;
    selectedBoard: Board | null;
    placedComponents: PlacedComponent[];
    wires?: CircuitWire[];
    selectedComponentId: string | null;
    /** Firmware files are stored in the project so the code editor works offline. */
    codeFiles?: WorkspaceCodeFile[];
    activeCodeFileId?: string | null;
}
