
import type { ComponentDefinition } from '../types/component';


export const componentLibrary: ComponentDefinition[] = [
    {
        id: 'resistor',
        name: 'Resistor',
        category: 'passive',
        description: 'A passive component used to limit current and divide voltage.',
        pins: [
            {
                id: 'pin-1',
                name: 'Pin 1',
                type: 'other',
                number: '1',
            },
            {
                id: 'pin-2',
                name: 'Pin 2',
                type: 'other',
                number: '2',
            },
        ],
        properties: [
            {
                id: 'resistance',
                name: 'Resistance',
                type: 'number',
                defaultValue: 1000,
                unit: 'Ω',
            },
            {
                id: 'tolerance',
                name: 'Tolerance',
                type: 'number',
                defaultValue: 5,
                unit: '%',
            },
            {
                id: 'power-rating',
                name: 'Power Rating',
                type: 'number',
                defaultValue: 0.25,
                unit: 'W',
            },
        ],
    },

    {
        id: 'led',
        name: 'LED',
        category: 'actuator',
        description: 'A light-emitting diode used as an electronic indicator or light source.',
        pins: [
            {
                id: 'anode',
                name: 'Anode',
                type: 'digital',
                number: 'A',
            },
            {
                id: 'cathode',
                name: 'Cathode',
                type: 'ground',
                number: 'K',
            },
        ],
        properties: [
            {
                id: 'forward-voltage',
                name: 'Forward Voltage',
                type: 'number',
                defaultValue: 2,
                unit: 'V',
            },
            {
                id: 'forward-current',
                name: 'Forward Current',
                type: 'number',
                defaultValue: 20,
                unit: 'mA',
            },
        ],
    },

    {
        id: 'push-button',
        name: 'Push Button',
        category: 'passive',
        description: 'A momentary switch used to provide user input to an electronic circuit.',
        pins: [
            {
                id: 'pin-1',
                name: 'Pin 1',
                type: 'digital',
                number: '1',
            },
            {
                id: 'pin-2',
                name: 'Pin 2',
                type: 'digital',
                number: '2',
            },
        ],
        properties: [],
    },

    {
        id: 'capacitor',
        name: 'Capacitor',
        category: 'passive',
        description: 'A passive component used to store electrical charge and filter signals.',
        pins: [
            {
                id: 'positive',
                name: 'Positive',
                type: 'other',
                number: '1',
            },
            {
                id: 'negative',
                name: 'Negative',
                type: 'other',
                number: '2',
            },
        ],
        properties: [
            {
                id: 'capacitance',
                name: 'Capacitance',
                type: 'number',
                defaultValue: 100,
                unit: 'µF',
            },
            {
                id: 'voltage-rating',
                name: 'Voltage Rating',
                type: 'number',
                defaultValue: 16,
                unit: 'V',
            },
        ],
    },
];