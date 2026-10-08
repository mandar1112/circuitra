import type { ComponentDefinition } from '../types/component';


export const componentLibrary: ComponentDefinition[] = [

    {
        id: 'resistor',
        version: '1.0.0',
        name: 'Resistor',
        category: 'Passive',
        description: 'A passive component used to limit current and divide voltage.',

        pins: [
            {
                id: 'pin-1',
                number: '1',
                name: 'Pin 1',
                electricalType: 'passive',
            },
            {
                id: 'pin-2',
                number: '2',
                name: 'Pin 2',
                electricalType: 'passive',
            },
        ],

        properties: [
            {
                id: 'resistance',
                name: 'Resistance',
                type: 'quantity',
                defaultValue: '1000',
                editable: true,
                unit: 'Ω',
            },
            {
                id: 'tolerance',
                name: 'Tolerance',
                type: 'percentage',
                defaultValue: '5',
                editable: true,
                unit: '%',
            },
            {
                id: 'power-rating',
                name: 'Power Rating',
                type: 'quantity',
                defaultValue: '0.25',
                editable: true,
                unit: 'W',
            },
            {
                id: 'package',
                name: 'Package',
                type: 'select',
                defaultValue: 'Through Hole',
                editable: true,
                options: [
                    {
                        label: 'Through Hole',
                        value: 'Through Hole',
                    },
                    {
                        label: 'SMD 0805',
                        value: 'SMD 0805',
                    },
                    {
                        label: 'SMD 0603',
                        value: 'SMD 0603',
                    },
                ],
            },
        ],

        assets: {
            symbol: null,
            footprint: null,
            model3D: null,
        },

        compatibility: {
            boards: [],
            frameworks: [],
        },

        simulation: {
            model: 'resistor',
            supported: true,
        },

        provenance: {
            source: 'Circuitra Starter Library',
            sourceUrl: '',
            license: 'Internal starter data',
            modified: true,
        },
    },


    {
        id: 'led',
        version: '1.0.0',
        name: 'LED',
        category: 'Actuator',
        description: 'A light-emitting diode used as an electronic indicator or light source.',

        pins: [
            {
                id: 'anode',
                number: 'A',
                name: 'Anode',
                electricalType: 'digital',
            },
            {
                id: 'cathode',
                number: 'K',
                name: 'Cathode',
                electricalType: 'ground',
            },
        ],

        properties: [
            {
                id: 'color',
                name: 'Color',
                type: 'select',
                defaultValue: 'Red',
                editable: true,
                options: [
                    {
                        label: 'Red',
                        value: 'Red',
                    },
                    {
                        label: 'Green',
                        value: 'Green',
                    },
                    {
                        label: 'Blue',
                        value: 'Blue',
                    },
                    {
                        label: 'Yellow',
                        value: 'Yellow',
                    },
                    {
                        label: 'White',
                        value: 'White',
                    },
                ],
            },
            {
                id: 'forward-voltage',
                name: 'Forward Voltage',
                type: 'quantity',
                defaultValue: '2',
                editable: true,
                unit: 'V',
            },
            {
                id: 'forward-current',
                name: 'Forward Current',
                type: 'quantity',
                defaultValue: '20',
                editable: true,
                unit: 'mA',
            },
        ],

        assets: {
            symbol: null,
            footprint: null,
            model3D: null,
        },

        compatibility: {
            boards: [],
            frameworks: [],
        },

        simulation: {
            model: 'led',
            supported: true,
        },

        provenance: {
            source: 'Circuitra Starter Library',
            sourceUrl: '',
            license: 'Internal starter data',
            modified: true,
        },
    },


    {
        id: 'push-button',
        version: '1.0.0',
        name: 'Push Button',
        category: 'Passive',
        description: 'A momentary switch used to provide user input to an electronic circuit.',

        pins: [
            {
                id: 'pin-1',
                number: '1',
                name: 'Pin 1',
                electricalType: 'digital',
            },
            {
                id: 'pin-2',
                number: '2',
                name: 'Pin 2',
                electricalType: 'digital',
            },
        ],

        properties: [
            {
                id: 'normally',
                name: 'Default State',
                type: 'select',
                defaultValue: 'Open',
                editable: true,
                options: [
                    {
                        label: 'Open',
                        value: 'Open',
                    },
                    {
                        label: 'Closed',
                        value: 'Closed',
                    },
                ],
            },
        ],

        assets: {
            symbol: null,
            footprint: null,
            model3D: null,
        },

        compatibility: {
            boards: [],
            frameworks: [],
        },

        simulation: {
            model: 'push-button',
            supported: true,
        },

        provenance: {
            source: 'Circuitra Starter Library',
            sourceUrl: '',
            license: 'Internal starter data',
            modified: true,
        },
    },


    {
        id: 'capacitor',
        version: '1.0.0',
        name: 'Capacitor',
        category: 'Passive',
        description: 'A passive component used to store electrical charge and filter signals.',

        pins: [
            {
                id: 'positive',
                number: '1',
                name: 'Positive',
                electricalType: 'passive',
            },
            {
                id: 'negative',
                number: '2',
                name: 'Negative',
                electricalType: 'passive',
            },
        ],

        properties: [
            {
                id: 'capacitance',
                name: 'Capacitance',
                type: 'quantity',
                defaultValue: '100',
                editable: true,
                unit: 'µF',
            },
            {
                id: 'voltage-rating',
                name: 'Voltage Rating',
                type: 'quantity',
                defaultValue: '16',
                editable: true,
                unit: 'V',
            },
            {
                id: 'type',
                name: 'Type',
                type: 'select',
                defaultValue: 'Electrolytic',
                editable: true,
                options: [
                    {
                        label: 'Electrolytic',
                        value: 'Electrolytic',
                    },
                    {
                        label: 'Ceramic',
                        value: 'Ceramic',
                    },
                    {
                        label: 'Film',
                        value: 'Film',
                    },
                ],
            },
        ],

        assets: {
            symbol: null,
            footprint: null,
            model3D: null,
        },

        compatibility: {
            boards: [],
            frameworks: [],
        },

        simulation: {
            model: 'capacitor',
            supported: true,
        },

        provenance: {
            source: 'Circuitra Starter Library',
            sourceUrl: '',
            license: 'Internal starter data',
            modified: true,
        },
    },

];