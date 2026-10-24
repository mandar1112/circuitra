import type { ComponentDefinition } from '../types/component';


const originalStarterComponents: ComponentDefinition[] = [

    {
        id: 'resistor',
        version: '1.0.0',
        name: 'Resistor',
        category: 'Passive',
        referencePrefix: 'R',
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
        category: 'Actuators',
        referencePrefix: 'L',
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
        referencePrefix: 'PB',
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
            { id: 'pin-1b', number: '1B', name: 'Pin 1 (second leg)', electricalType: 'digital' },
            { id: 'pin-2b', number: '2B', name: 'Pin 2 (second leg)', electricalType: 'digital' },
        ],
        internalPinGroups: [['pin-1', 'pin-1b'], ['pin-2', 'pin-2b']],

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
        referencePrefix: 'C',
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

/** Curated beginner-friendly catalogue shown by default in Circuitra. */
function starterComponent(
    id: string, name: string, category: ComponentDefinition['category'], prefix: string,
    description: string, pinNames: Array<{ id: string; name: string; electricalType?: ComponentDefinition['pins'][number]['electricalType'] }>,
): ComponentDefinition {
    return {
        id, version: '1.0.0', name, category, referencePrefix: prefix, description,
        pins: pinNames.map((pin, index) => ({ id: pin.id, number: String(index + 1), name: pin.name, electricalType: pin.electricalType ?? 'unspecified' })),
        properties: [], assets: { symbol: null, footprint: null, model3D: null },
        compatibility: { boards: [], frameworks: [] }, simulation: { model: null, supported: false },
        provenance: { source: 'Circuitra Essentials', sourceUrl: '', license: 'Original Circuitra metadata and artwork; verify datasheets before hardware use', modified: true },
    };
}
const digitalPins = (count: number, prefix = 'D') => Array.from({ length: count }, (_, i) => ({ id: `${prefix}${i}`, name: `${prefix}${i}`, electricalType: 'bidirectional' as const }));
const powerPins = [
    { id: '3V3', name: '3.3V', electricalType: 'power-output' as const },
    { id: '5V', name: '5V', electricalType: 'power-output' as const },
    { id: 'VIN', name: 'VIN', electricalType: 'power-input' as const },
    { id: 'GND', name: 'GND', electricalType: 'ground' as const },
];
const starterEssentials: ComponentDefinition[] = [
    { ...starterComponent('board-arduino-uno', 'Arduino Uno R3', 'Boards', 'U', 'ATmega328P development board for beginner projects.', [...digitalPins(14), ...digitalPins(6, 'A'), ...powerPins, { id: 'IOREF', name: 'IOREF', electricalType: 'power-output' as const }, { id: 'RESET', name: 'RESET', electricalType: 'input' as const }, { id: 'AREF', name: 'AREF', electricalType: 'input' as const }, { id: 'GND2', name: 'GND (second pad)', electricalType: 'ground' as const }, { id: 'GND3', name: 'GND (third pad)', electricalType: 'ground' as const }, { id: 'A4.2', name: 'A4 (second pad)', electricalType: 'bidirectional' as const }, { id: 'A5.2', name: 'A5 (second pad)', electricalType: 'bidirectional' as const }]), internalPinGroups: [['GND', 'GND2', 'GND3'], ['A4', 'A4.2'], ['A5', 'A5.2']] },
    { ...starterComponent('board-esp32-devkit', 'ESP32 DevKit', 'Boards', 'U', 'Wi-Fi and Bluetooth development board; verify pin restrictions for your exact board.', [...[0,1,2,3,4,5,12,13,14,15,16,17,18,19,21,22,23,25,26,27,32,33,34,35,36,39].map(n => ({ id: `GPIO${n}`, name: `GPIO${n}`, electricalType: 'bidirectional' as const })), { id: 'EN', name: 'EN', electricalType: 'input' as const }, ...powerPins, { id: 'GND2', name: 'GND (second pad)', electricalType: 'ground' as const }]), internalPinGroups: [['GND', 'GND2']] },
    starterComponent('board-raspberry-pi-pico', 'Raspberry Pi Pico', 'Boards', 'U', 'RP2040 development board with 40 GPIO, power and ADC pins.', [
        ...['GP0','GP1','GP2','GP3','GP4','GP5','GP6','GP7','GP8','GP9','GP10','GP11','GP12','GP13','GP14','GP15','GP16','GP17','GP18','GP19','GP20','GP21','GP22','GP26','GP27','GP28'].map(id => ({ id, name: id, electricalType: 'bidirectional' as const })),
        { id: 'RUN', name: 'RUN (Reset)', electricalType: 'input' as const },
        { id: 'ADC_VREF', name: 'ADC VREF', electricalType: 'power-input' as const },
        { id: '3V3', name: '3V3 Output', electricalType: 'power-output' as const },
        { id: '3V3_EN', name: '3V3 Enable', electricalType: 'input' as const },
        { id: 'VSYS', name: 'VSYS (1.8V - 5.5V)', electricalType: 'power-input' as const },
        { id: 'VBUS', name: 'VBUS (USB 5V)', electricalType: 'power-output' as const },
        { id: 'GND', name: 'GND', electricalType: 'ground' as const },
        { id: 'GND2', name: 'GND 2', electricalType: 'ground' as const },
        { id: 'GND3', name: 'GND 3', electricalType: 'ground' as const },
        { id: 'GND4', name: 'GND 4', electricalType: 'ground' as const },
        { id: 'GND5', name: 'GND 5', electricalType: 'ground' as const },
        { id: 'GND6', name: 'GND 6', electricalType: 'ground' as const },
        { id: 'GND7', name: 'AGND', electricalType: 'ground' as const },
        { id: 'GND8', name: 'GND 8', electricalType: 'ground' as const },
    ]),
    starterComponent('breadboard-half', 'Half-size Breadboard', 'Other', 'BB', '30-row solderless breadboard with individually selectable terminal holes and split power rails.', []),
    starterComponent('breadboard-full', 'Full-size Breadboard', 'Other', 'BB', '60-row solderless breadboard with individually selectable terminal holes and split power rails.', []),
    starterComponent('potentiometer', 'Potentiometer', 'Passive', 'RV', 'Adjustable three-terminal resistor.', [{ id: 'pin-1', name: 'End 1', electricalType: 'passive' }, { id: 'wiper', name: 'Wiper', electricalType: 'passive' }, { id: 'pin-3', name: 'End 2', electricalType: 'passive' }]),
    starterComponent('slide-potentiometer', 'Slide Potentiometer', 'Passive', 'RV', 'Linear slider potentiometer for smooth analog control.', [{ id: 'pin-1', name: 'GND', electricalType: 'ground' }, { id: 'wiper', name: 'Wiper (SIG)', electricalType: 'passive' }, { id: 'pin-3', name: 'VCC', electricalType: 'power-input' }]),
    starterComponent('electrolytic-capacitor', 'Electrolytic Capacitor', 'Passive', 'C', 'Polarized capacitor for smoothing and bulk energy storage.', [{ id: 'positive', name: 'Positive (+)', electricalType: 'passive' }, { id: 'negative', name: 'Negative (−)', electricalType: 'passive' }]),
    starterComponent('ceramic-capacitor', 'Ceramic Disc Capacitor', 'Passive', 'C', 'Non-polarized high-frequency filtering capacitor (100nF / 0.1µF).', [{ id: 'pin-1', name: 'Lead 1', electricalType: 'passive' }, { id: 'pin-2', name: 'Lead 2', electricalType: 'passive' }]),
    starterComponent('diode-rectifier', 'Rectifier Diode 1N4007', 'Passive', 'D', 'Allows current primarily in one direction (Anode to Cathode).', [{ id: 'anode', name: 'Anode (+)', electricalType: 'passive' }, { id: 'cathode', name: 'Cathode (−)', electricalType: 'passive' }]),
    starterComponent('rgb-led', 'RGB LED', 'Actuators', 'LED', 'Red, green and blue LEDs in one package with a common pin.', [{ id: 'red', name: 'Red', electricalType: 'passive' }, { id: 'common', name: 'Common', electricalType: 'passive' }, { id: 'green', name: 'Green', electricalType: 'passive' }, { id: 'blue', name: 'Blue', electricalType: 'passive' }]),
    starterComponent('pushbutton-6mm', '6mm Tactile Button', 'Passive', 'PB', 'Miniature 6x6mm momentary tactile push button.', [
        { id: 'pin-1', name: 'Contact 1A', electricalType: 'digital' },
        { id: 'pin-2', name: 'Contact 2A', electricalType: 'digital' },
        { id: 'pin-1b', name: 'Contact 1B', electricalType: 'digital' },
        { id: 'pin-2b', name: 'Contact 2B', electricalType: 'digital' },
    ]),
    starterComponent('slide-switch', 'Slide Switch', 'Other', 'SW', 'Three-contact slide switch.', [{ id: 'pin-1', name: 'Contact 1', electricalType: 'passive' }, { id: 'pin-2', name: 'Common contact', electricalType: 'passive' }, { id: 'pin-3', name: 'Contact 3', electricalType: 'passive' }]),
    starterComponent('ldr-photoresistor', 'Photoresistor (LDR)', 'Sensors', 'R', 'Light-dependent resistor, often used in a voltage divider.', [{ id: 'pin-1', name: 'Lead 1', electricalType: 'passive' }, { id: 'pin-2', name: 'Lead 2', electricalType: 'passive' }]),
    starterComponent('thermistor-ntc', 'NTC Thermistor', 'Sensors', 'TH', 'Resistance changes with temperature.', [{ id: 'pin-1', name: 'Lead 1', electricalType: 'passive' }, { id: 'pin-2', name: 'Lead 2', electricalType: 'passive' }]),
    starterComponent('sensor-hc-sr04', 'HC-SR04 Ultrasonic Sensor', 'Sensors', 'US', 'Measures distance using ultrasonic pulses.', [{ id: 'VCC', name: 'VCC', electricalType: 'power-input' }, { id: 'TRIG', name: 'TRIG', electricalType: 'input' }, { id: 'ECHO', name: 'ECHO', electricalType: 'output' }, { id: 'GND', name: 'GND', electricalType: 'ground' }]),
    starterComponent('sensor-dht22', 'DHT22 Temperature & Humidity', 'Sensors', 'U', 'Digital temperature and humidity sensor module.', [{ id: 'VCC', name: 'VCC', electricalType: 'power-input' }, { id: 'DATA', name: 'DATA', electricalType: 'bidirectional' }, { id: 'NC', name: 'Not connected (NC)', electricalType: 'no-connect' }, { id: 'GND', name: 'GND', electricalType: 'ground' }]),
    starterComponent('sensor-pir', 'PIR Motion Sensor', 'Sensors', 'U', 'Detects motion of people and warm objects.', [{ id: 'VCC', name: 'VCC', electricalType: 'power-input' }, { id: 'OUT', name: 'OUT', electricalType: 'output' }, { id: 'GND', name: 'GND', electricalType: 'ground' }]),
    starterComponent('servo-micro', 'Micro Servo Motor', 'Actuators', 'M', 'Three-wire position-controlled servo with interactive horn angle.', [{ id: 'VCC', name: 'V+', electricalType: 'power-input' }, { id: 'SIGNAL', name: 'Signal', electricalType: 'input' }, { id: 'GND', name: 'GND', electricalType: 'ground' }]),
    starterComponent('motor-dc', 'DC Motor', 'Actuators', 'M', 'Miniature DC toy motor with interactive spinning rotor.', [{ id: 'terminal-1', name: 'Terminal 1 (+)', electricalType: 'passive' }, { id: 'terminal-2', name: 'Terminal 2 (−)', electricalType: 'passive' }]),
    starterComponent('buzzer-active', 'Active Buzzer', 'Actuators', 'BZ', 'Produces a 2.5kHz audible alert tone when powered.', [{ id: 'positive', name: 'Positive (+)', electricalType: 'power-input' }, { id: 'negative', name: 'Negative (−)', electricalType: 'ground' }]),
    starterComponent('relay-module', '5V SPDT Relay Module', 'Actuators', 'K', 'Electrically isolated electromagnetic relay switch.', [{ id: 'VCC', name: 'Coil (+5V)', electricalType: 'power-input' }, { id: 'GND', name: 'Coil (GND)', electricalType: 'ground' }, { id: 'COM', name: 'Common (P1)', electricalType: 'passive' }, { id: 'NO', name: 'Normally Open', electricalType: 'passive' }, { id: 'NC', name: 'Normally Closed', electricalType: 'passive' }]),
    starterComponent('display-lcd-1602', 'LCD 16×2 Display', 'Displays', 'DS', 'HD44780-style 16-pin character display. Check exact module/backlight pinout before wiring.', [{ id: 'VSS', name: 'GND', electricalType: 'ground' }, { id: 'VDD', name: 'VCC', electricalType: 'power-input' }, { id: 'V0', name: 'Contrast', electricalType: 'input' }, { id: 'RS', name: 'RS', electricalType: 'input' }, { id: 'RW', name: 'Read/Write', electricalType: 'input' }, { id: 'E', name: 'Enable', electricalType: 'input' }, { id: 'D0', name: 'D0', electricalType: 'input' }, { id: 'D1', name: 'D1', electricalType: 'input' }, { id: 'D2', name: 'D2', electricalType: 'input' }, { id: 'D3', name: 'D3', electricalType: 'input' }, { id: 'D4', name: 'D4', electricalType: 'input' }, { id: 'D5', name: 'D5', electricalType: 'input' }, { id: 'D6', name: 'D6', electricalType: 'input' }, { id: 'D7', name: 'D7', electricalType: 'input' }, { id: 'A', name: 'Backlight anode', electricalType: 'power-input' }, { id: 'K', name: 'Backlight cathode', electricalType: 'ground' }]),
    starterComponent('display-oled-i2c', 'I²C OLED Display', 'Displays', 'DS', 'Small 0.96 inch SSD1306 128x64 I²C OLED module.', [{ id: 'VCC', name: 'VCC', electricalType: 'power-input' }, { id: 'GND', name: 'GND', electricalType: 'ground' }, { id: 'SCL', name: 'SCL', electricalType: 'bidirectional' }, { id: 'SDA', name: 'SDA', electricalType: 'bidirectional' }]),
    starterComponent('display-seven-segment', '7-Segment Display', 'Displays', 'DS', 'Single-digit seven-segment display with decimal point and two common pins.', [...['A','B','C','D','E','F','G','DP'].map(id => ({ id, name: id === 'DP' ? 'Decimal point' : `Segment ${id}`, electricalType: 'input' as const })), { id: 'COM', name: 'Common 1', electricalType: 'passive' as const }, { id: 'COM2', name: 'Common 2', electricalType: 'passive' as const }]),
    starterComponent('battery-9v', '9V Transistor Battery', 'Power', 'BT', 'Standard 9V PP3 alkaline battery with snap connectors.', [{ id: 'positive', name: 'Positive (+9V)', electricalType: 'power-output' }, { id: 'negative', name: 'Negative (GND)', electricalType: 'ground' }]),
    starterComponent('battery-aa', '2x AA Battery Pack', 'Power', 'BT', 'Dual AA battery holder supplying 3.0V DC.', [{ id: 'positive', name: 'Positive (+3V)', electricalType: 'power-output' }, { id: 'negative', name: 'Negative (GND)', electricalType: 'ground' }]),
    starterComponent('battery-coin-cr2032', 'CR2032 Coin Cell', 'Power', 'BT', '3V lithium coin cell battery for low-power IoT circuits.', [{ id: 'positive', name: 'Positive (+3V)', electricalType: 'power-output' }, { id: 'negative', name: 'Negative (GND)', electricalType: 'ground' }]),
    starterComponent('power-regulator-7805', '5V Voltage Regulator LM7805', 'Power', 'U', 'TO-220 linear regulator producing a steady +5V DC output.', [{ id: 'VIN', name: 'Input (VIN)', electricalType: 'power-input' }, { id: 'GND', name: 'Ground (GND)', electricalType: 'ground' }, { id: 'VOUT', name: '5V Output (VOUT)', electricalType: 'power-output' }]),
    starterComponent('transistor-npn', 'NPN Transistor 2N2222', 'Other', 'Q', 'General-purpose TO-92 NPN bipolar junction transistor.', [{ id: 'E', name: 'Emitter (E)', electricalType: 'passive' }, { id: 'B', name: 'Base (B)', electricalType: 'input' }, { id: 'C', name: 'Collector (C)', electricalType: 'passive' }]),
    starterComponent('mosfet-n-channel', 'N-Channel MOSFET IRF540', 'Other', 'Q', 'TO-220 high-current power MOSFET switch.', [{ id: 'G', name: 'Gate (G)', electricalType: 'input' }, { id: 'D', name: 'Drain (D)', electricalType: 'passive' }, { id: 'S', name: 'Source (S)', electricalType: 'passive' }]),
    starterComponent('ic-555', 'NE555 Precision Timer IC', 'Other', 'U', 'Classic 8-pin DIP precision timing and pulse oscillator IC.', [
        { id: 'GND', name: 'Pin 1: GND', electricalType: 'ground' },
        { id: 'TRIG', name: 'Pin 2: TRIG', electricalType: 'input' },
        { id: 'OUT', name: 'Pin 3: OUT', electricalType: 'output' },
        { id: 'RESET', name: 'Pin 4: RESET', electricalType: 'input' },
        { id: 'CTRL', name: 'Pin 5: CV', electricalType: 'input' },
        { id: 'THRESH', name: 'Pin 6: THRESH', electricalType: 'input' },
        { id: 'DISCH', name: 'Pin 7: DISCH', electricalType: 'passive' },
        { id: 'VCC', name: 'Pin 8: VCC', electricalType: 'power-input' },
    ]),
    starterComponent('ic-op-amp', 'LM358 Dual Operational Amplifier', 'Other', 'U', 'Dual low-power operational amplifier in DIP-8 package.', [
        { id: 'OUT', name: 'Pin 1: OUT1', electricalType: 'output' },
        { id: 'IN-', name: 'Pin 2: IN1-', electricalType: 'input' },
        { id: 'IN+', name: 'Pin 3: IN1+', electricalType: 'input' },
        { id: 'VEE', name: 'Pin 4: GND / VEE', electricalType: 'ground' },
        { id: 'IN2+', name: 'Pin 5: IN2+', electricalType: 'input' },
        { id: 'IN2-', name: 'Pin 6: IN2-', electricalType: 'input' },
        { id: 'OUT2', name: 'Pin 7: OUT2', electricalType: 'output' },
        { id: 'VCC', name: 'Pin 8: VCC', electricalType: 'power-input' },
    ]),
    starterComponent('board-franzininho', 'Franzininho ATtiny85', 'Boards', 'U', 'Open-hardware ATtiny85 DIY development board with USB.', [
        { id: 'PB0', name: 'PB0 (MOSI / SDA / PWM)', electricalType: 'bidirectional' },
        { id: 'PB1', name: 'PB1 (MISO / PWM)', electricalType: 'bidirectional' },
        { id: 'PB2', name: 'PB2 (SCK / SCL / ADC1)', electricalType: 'bidirectional' },
        { id: 'PB3', name: 'PB3 (ADC3)', electricalType: 'bidirectional' },
        { id: 'PB4', name: 'PB4 (ADC2 / PWM)', electricalType: 'bidirectional' },
        { id: 'PB5', name: 'PB5 (RESET / ADC0)', electricalType: 'input' },
        { id: 'VIN', name: 'VIN (7-12V)', electricalType: 'power-input' },
        { id: 'VCC.1', name: '5V Output', electricalType: 'power-output' },
        { id: 'GND.1', name: 'GND', electricalType: 'ground' },
    ]),
    starterComponent('input-ir-remote', 'Infrared Remote Controller', 'Communication', 'U', 'Handheld 21-button infrared remote control transmitter.', []),
    starterComponent('connector-4pin', '4-Pin Connector', 'Communication', 'J', 'Generic four-pin header for module and off-board connections.', [1,2,3,4].map(n => ({ id: `pin-${n}`, name: `Pin ${n}`, electricalType: 'unspecified' as const }))),
];


const wokwiExtendedParts: ComponentDefinition[] = [
    starterComponent('board-arduino-mega', 'Arduino Mega 2560', 'Boards', 'U', 'Wokwi Arduino Mega visual model with native pin locations.', [...digitalPins(54), ...digitalPins(16, 'A'), ...powerPins, { id: 'SDA', name: 'SDA', electricalType: 'bidirectional' }, { id: 'SCL', name: 'SCL', electricalType: 'bidirectional' }, { id: 'AREF', name: 'AREF', electricalType: 'input' }, { id: 'IOREF', name: 'IOREF', electricalType: 'power-output' }, { id: 'RESET', name: 'RESET', electricalType: 'input' }, { id: '5V2', name: '5V (second pad)', electricalType: 'power-output' }, { id: 'GND2', name: 'GND 2', electricalType: 'ground' }, { id: 'GND3', name: 'GND 3', electricalType: 'ground' }, { id: 'GND4', name: 'GND 4', electricalType: 'ground' }, { id: 'GND5', name: 'GND 5', electricalType: 'ground' }]),
    starterComponent('board-arduino-nano', 'Arduino Nano', 'Boards', 'U', 'Compact Arduino Nano with native Wokwi pins.', [...digitalPins(14), ...digitalPins(8, 'A'), ...powerPins, { id: 'RESET', name: 'RESET', electricalType: 'input' }, { id: 'AREF', name: 'AREF', electricalType: 'input' }, { id: '3V3', name: '3.3V', electricalType: 'power-output' }, { id: 'GND2', name: 'GND 2', electricalType: 'ground' }, { id: 'GND3', name: 'GND 3', electricalType: 'ground' }, { id: '5V2', name: '5V 2', electricalType: 'power-output' }]),
    starterComponent('board-nano-rp2040-connect', 'Arduino Nano RP2040 Connect', 'Boards', 'U', 'Nano RP2040 Connect visual model with native pin markers.', [...digitalPins(22, 'D'), ...digitalPins(8, 'A'), ...powerPins]),
    starterComponent('sensor-photoresistor', 'Photoresistor Module', 'Sensors', 'U', 'Wokwi photoresistor module with VCC, GND, DO and AO pins.', [{ id: 'VCC', name: 'VCC', electricalType: 'power-input' }, { id: 'GND', name: 'GND', electricalType: 'ground' }, { id: 'DO', name: 'Digital output', electricalType: 'output' }, { id: 'AO', name: 'Analog output', electricalType: 'output' }]),
    starterComponent('sensor-ntc-temperature', 'NTC Temperature Sensor Module', 'Sensors', 'U', 'Wokwi NTC temperature sensor with native connection points.', [{ id: 'GND', name: 'GND', electricalType: 'ground' }, { id: 'VCC', name: 'VCC', electricalType: 'power-input' }, { id: 'OUT', name: 'Analog output', electricalType: 'output' }]),
    starterComponent('sensor-gas', 'Gas Sensor Module', 'Sensors', 'U', 'Wokwi gas sensor module with native pin locations.', [{ id: 'VCC', name: 'VCC', electricalType: 'power-input' }, { id: 'GND', name: 'GND', electricalType: 'ground' }, { id: 'DO', name: 'Digital output', electricalType: 'output' }, { id: 'AO', name: 'Analog output', electricalType: 'output' }]),
    starterComponent('sensor-flame', 'Flame Sensor Module', 'Sensors', 'U', 'Wokwi flame sensor module with native pin locations.', [{ id: 'VCC', name: 'VCC', electricalType: 'power-input' }, { id: 'GND', name: 'GND', electricalType: 'ground' }, { id: 'DO', name: 'Digital output', electricalType: 'output' }, { id: 'AO', name: 'Analog output', electricalType: 'output' }]),
    starterComponent('sensor-heartbeat', 'Heartbeat Sensor', 'Sensors', 'U', 'Wokwi heartbeat sensor visual model.', [{ id: 'VCC', name: 'VCC', electricalType: 'power-input' }, { id: 'GND', name: 'GND', electricalType: 'ground' }, { id: 'SIG', name: 'Signal', electricalType: 'output' }]),
    starterComponent('sensor-hx711', 'HX711 Load Cell Amplifier', 'Sensors', 'U', 'Wokwi HX711 board visual model for load-cell projects.', [{ id: 'VCC', name: 'VCC', electricalType: 'power-input' }, { id: 'GND', name: 'GND', electricalType: 'ground' }, { id: 'SCK', name: 'Clock', electricalType: 'input' }, { id: 'DT', name: 'Data', electricalType: 'output' }]),
    starterComponent('sensor-mpu6050', 'MPU6050 IMU', 'Sensors', 'U', 'Six-axis motion sensor with I²C pins.', [{ id: 'VCC', name: 'VCC', electricalType: 'power-input' }, { id: 'GND', name: 'GND', electricalType: 'ground' }, { id: 'SCL', name: 'SCL', electricalType: 'bidirectional' }, { id: 'SDA', name: 'SDA', electricalType: 'bidirectional' }]),
    starterComponent('sensor-big-sound', 'Big Sound Sensor', 'Sensors', 'U', 'Wokwi sound sensor board visual model.', [{ id: 'VCC', name: 'VCC', electricalType: 'power-input' }, { id: 'GND', name: 'GND', electricalType: 'ground' }, { id: 'DO', name: 'Digital output', electricalType: 'output' }, { id: 'AO', name: 'Analog output', electricalType: 'output' }]),
    starterComponent('sensor-small-sound', 'Small Sound Sensor', 'Sensors', 'U', 'Wokwi small sound sensor visual model.', [{ id: 'VCC', name: 'VCC', electricalType: 'power-input' }, { id: 'GND', name: 'GND', electricalType: 'ground' }, { id: 'DO', name: 'Digital output', electricalType: 'output' }, { id: 'AO', name: 'Analog output', electricalType: 'output' }]),
    starterComponent('input-analog-joystick', 'Analog Joystick', 'Actuators', 'SW', 'Two-axis analog joystick with select switch.', [{ id: 'VCC', name: 'VCC', electricalType: 'power-input' }, { id: 'GND', name: 'GND', electricalType: 'ground' }, { id: 'VERT', name: 'Vertical', electricalType: 'output' }, { id: 'HORZ', name: 'Horizontal', electricalType: 'output' }, { id: 'SEL', name: 'Select', electricalType: 'output' }]),
    starterComponent('input-dip-switch-8', '8-Position DIP Switch', 'Actuators', 'SW', 'Eight independently addressable switches with native physical pins.', Array.from({ length: 8 }, (_, index) => ({ id: `${index + 1}a`, name: `Switch ${index + 1} side A`, electricalType: 'passive' as const })).concat(Array.from({ length: 8 }, (_, index) => ({ id: `${8 - index}b`, name: `Switch ${8 - index} side B`, electricalType: 'passive' as const })))),
    starterComponent('input-membrane-keypad', '4×4 Membrane Keypad', 'Actuators', 'SW', 'Matrix keypad with row and column connections.', ['R1','R2','R3','R4','C1','C2','C3','C4'].map((id) => ({ id, name: id, electricalType: 'bidirectional' as const }))),
    starterComponent('input-ir-receiver', 'IR Receiver', 'Communication', 'U', 'Infrared receiver component visual model.', [{ id: 'OUT', name: 'OUT', electricalType: 'output' }, { id: 'GND', name: 'GND', electricalType: 'ground' }, { id: 'VCC', name: 'VCC', electricalType: 'power-input' }]),
    starterComponent('input-rotary-dialer', 'Rotary Dialer', 'Actuators', 'SW', 'Interactive rotary dialer visual model.', [{ id: 'GND', name: 'GND', electricalType: 'ground' }, { id: 'DIAL', name: 'Dial', electricalType: 'output' }, { id: 'PULSE', name: 'Pulse', electricalType: 'output' }]),
    starterComponent('input-ky040', 'KY-040 Rotary Encoder', 'Actuators', 'SW', 'Rotary encoder with clock, data and push switch.', [{ id: 'CLK', name: 'CLK', electricalType: 'output' }, { id: 'DT', name: 'DT', electricalType: 'output' }, { id: 'SW', name: 'SW', electricalType: 'output' }, { id: '+', name: 'VCC', electricalType: 'power-input' }, { id: 'GND', name: 'GND', electricalType: 'ground' }]),
    starterComponent('input-tilt-switch', 'Tilt Switch', 'Actuators', 'SW', 'Tilt-controlled switch with native visual model.', [{ id: '1', name: 'Contact 1', electricalType: 'passive' }, { id: '2', name: 'Contact 2', electricalType: 'passive' }]),
    starterComponent('display-lcd-2004', 'LCD 20×4 Display', 'Displays', 'DS', 'Character LCD with four text rows and native model pins.', [{ id: 'VSS', name: 'GND', electricalType: 'ground' }, { id: 'VDD', name: 'VCC', electricalType: 'power-input' }, { id: 'V0', name: 'Contrast', electricalType: 'input' }, { id: 'RS', name: 'RS', electricalType: 'input' }, { id: 'RW', name: 'Read/Write', electricalType: 'input' }, { id: 'E', name: 'Enable', electricalType: 'input' }, ...digitalPins(8, 'D'), { id: 'A', name: 'Backlight anode', electricalType: 'power-input' }, { id: 'K', name: 'Backlight cathode', electricalType: 'ground' }]),
    starterComponent('display-ili9341', 'ILI9341 TFT Display', 'Displays', 'DS', 'SPI TFT display module with touch pins represented where available.', ['VCC','GND','CS','RESET','DC','MOSI','SCK','LED','MISO','T_CS','T_CLK','T_DIN','T_DO','T_IRQ'].map((id) => ({ id, name: id, electricalType: 'bidirectional' as const }))),
    starterComponent('display-led-bar-graph', 'LED Bar Graph', 'Displays', 'DS', 'Multi-segment LED bar graph visual model.', Array.from({ length: 10 }, (_, index) => ({ id: `pin-${index + 1}`, name: `Segment ${index + 1}`, electricalType: 'input' as const }))),
    starterComponent('display-led-ring', 'LED Ring', 'Displays', 'DS', 'Addressable LED ring visual model.', [{ id: 'DIN', name: 'Data in', electricalType: 'input' }, { id: 'VCC', name: 'VCC', electricalType: 'power-input' }, { id: 'GND', name: 'GND', electricalType: 'ground' }]),
    starterComponent('display-neopixel', 'NeoPixel LED', 'Displays', 'DS', 'Single addressable RGB LED with data, power and ground.', [{ id: 'DIN', name: 'Data in', electricalType: 'input' }, { id: 'VCC', name: 'VCC', electricalType: 'power-input' }, { id: 'GND', name: 'GND', electricalType: 'ground' }]),
    starterComponent('display-neopixel-matrix', 'NeoPixel Matrix', 'Displays', 'DS', 'Addressable RGB LED matrix visual model.', [{ id: 'DIN', name: 'Data in', electricalType: 'input' }, { id: 'VCC', name: 'VCC', electricalType: 'power-input' }, { id: 'GND', name: 'GND', electricalType: 'ground' }]),
    starterComponent('storage-microsd', 'MicroSD Card', 'Communication', 'U', 'MicroSD card visual model for storage-connected projects.', ['CS','SCK','MOSI','MISO','VCC','GND'].map((id) => ({ id, name: id, electricalType: 'bidirectional' as const }))),
    starterComponent('rtc-ds1307', 'DS1307 RTC Module', 'Communication', 'U', 'Real-time clock visual model with I²C pins.', ['SDA','SCL','SQW','32K','VCC','GND'].map((id) => ({ id, name: id, electricalType: 'bidirectional' as const }))),
    starterComponent('motor-stepper', 'Stepper Motor', 'Actuators', 'M', 'Four-coil stepper motor visual model.', ['A+','A-','B+','B-'].map((id) => ({ id, name: id, electricalType: 'passive' as const }))),
    starterComponent('motor-biaxial-stepper', 'Biaxial Stepper', 'Actuators', 'M', 'Dual-axis stepper motor visual model.', ['A+','A-','B+','B-'].map((id) => ({ id, name: id, electricalType: 'passive' as const }))),
];

export const componentLibrary: ComponentDefinition[] = [...originalStarterComponents, ...starterEssentials, ...wokwiExtendedParts];
