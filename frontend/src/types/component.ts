
export type ComponentCategory = 'board' | 'sensor' | 'actuator' | 'display' | 'communication' | 'power' | 'passive' | 'other';

export type PinType = 'digital' | 'analog' | 'power' | 'ground' | 'communication' | 'other';


export interface ComponentPin {
    id: string;
    name: string;
    type: PinType;
    number?: string;
    voltage?: number;
}


export interface ComponentProperty {
    id: string;
    name: string;
    type: 'text' | 'number' | 'select' | 'boolean';
    defaultValue?: string | number | boolean;
    options?: string[];
    unit?: string;
}


export interface ComponentDefinition {
    id: string;
    name: string;
    category: ComponentCategory;

    manufacturer?: string;
    model?: string;

    description?: string;

    symbol?: string;
    footprint?: string;

    pins: ComponentPin[];

    properties: ComponentProperty[];

    power?: {
        minVoltage?: number;
        maxVoltage?: number;
    };
}