
export const componentCategories = [
    'Boards',
    'Sensors',
    'Actuators',
    'Displays',
    'Communication',
    'Power',
    'Passive',
    'Other',
] as const;

export type ComponentCategory = (typeof componentCategories)[number];

export type ComponentElectricalType =
    'input'
    | 'output'
    | 'bidirectional'
    | 'tri-state'
    | 'passive'
    | 'power-input'
    | 'power-output'
    | 'ground'
    | 'power'
    | 'digital'
    | 'analog'
    | 'no-connect'
    | 'unspecified';

export type ComponentPropertyType =
    'text'
    | 'number'
    | 'quantity'
    | 'percentage'
    | 'select'
    | 'boolean';

export interface ComponentPoint {
    x: number;
    y: number;
}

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
    electricalType: ComponentElectricalType;
    anchor?: ComponentPoint;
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
    category: ComponentCategory;
    referencePrefix: string;
    description: string;
    pins: ComponentPin[];
    /** Physical pads that are electrically the same node inside the component. */
    internalPinGroups?: string[][];
    properties: ComponentProperty[];
    assets: ComponentAssets;
    compatibility: ComponentCompatibility;
    simulation: ComponentSimulation;
    provenance: ComponentProvenance;
}

export interface ComponentInstance {
    instanceId: string;
    componentId: string;
    reference?: string;
    x: number;
    y: number;
    rotation: number;
    properties: Record<string, string>;
}
