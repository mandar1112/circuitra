export type ComponentPropertyType =
    | 'text'
    | 'number'
    | 'quantity'
    | 'percentage'
    | 'select'
    | 'boolean';


export interface ComponentPropertyOption {
    label: string;
    value: string;
}


export interface ComponentProperty {
    id: string;
    name: string;
    type: ComponentPropertyType;
    defaultValue: string;
    editable: boolean;
    unit?: string;
    options?: ComponentPropertyOption[];
}


export interface ComponentPin {
    id: string;
    number: string;
    name: string;
    electricalType: string;
}


export interface ComponentAssets {
    symbol: string | null;
    footprint: string | null;
    model3D: string | null;
}


export interface ComponentCompatibility {
    boards: string[];
    frameworks: string[];
}


export interface ComponentSimulation {
    model: string | null;
    supported: boolean;
}


export interface ComponentProvenance {
    source: string;
    sourceUrl: string;
    license: string;
    modified: boolean;
}


export interface ComponentDefinition {
    id: string;
    version: string;
    name: string;
    category: string;
    description: string;
    pins: ComponentPin[];
    properties: ComponentProperty[];
    assets: ComponentAssets;
    compatibility: ComponentCompatibility;
    simulation: ComponentSimulation;
    provenance: ComponentProvenance;
}


export interface ComponentInstance {
    instanceId: string;
    componentId: string;
    name: string;
    x: number;
    y: number;
    rotation: number;
    properties: Record<string, string>;
}