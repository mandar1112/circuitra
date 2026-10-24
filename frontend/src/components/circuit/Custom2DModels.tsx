import { useEffect, useId, useState } from 'react';
import type { CSSProperties } from 'react';
import type { WokwiModelMetrics, WokwiNativePin } from './WokwiModel';

export interface CustomModelSpec {
    id: string;
    name: string;
    width: number;
    height: number;
    pins: WokwiNativePin[];
}

export const customModelRegistry: Record<string, CustomModelSpec> = {
    'battery-9v': {
        id: 'battery-9v',
        name: '9V Battery',
        width: 72,
        height: 116,
        pins: [
            { name: 'negative', x: 23, y: 12, description: 'Negative terminal (−)', number: '−' },
            { name: 'positive', x: 49, y: 12, description: 'Positive terminal (+9V)', number: '+' },
        ],
    },
    'battery-aa': {
        id: 'battery-aa',
        name: '2x AA Battery Pack',
        width: 82,
        height: 104,
        pins: [
            { name: 'positive', x: 25, y: 96, description: 'Positive (+3V)', number: '+' },
            { name: 'negative', x: 57, y: 96, description: 'Ground / Negative (GND)', number: '−' },
        ],
    },
    'battery-coin-cr2032': {
        id: 'battery-coin-cr2032',
        name: 'CR2032 3V Coin Cell',
        width: 66,
        height: 66,
        pins: [
            { name: 'negative', x: 14, y: 33, description: 'Negative terminal (GND)', number: '−' },
            { name: 'positive', x: 52, y: 33, description: 'Positive terminal (+3V)', number: '+' },
        ],
    },
    'electrolytic-capacitor': {
        id: 'electrolytic-capacitor',
        name: 'Electrolytic Capacitor',
        width: 44,
        height: 80,
        pins: [
            { name: 'positive', x: 15, y: 74, description: 'Anode (+) longer lead', number: '+' },
            { name: 'negative', x: 29, y: 74, description: 'Cathode (−) marked with stripe', number: '−' },
        ],
    },
    capacitor: {
        id: 'capacitor',
        name: 'Capacitor',
        width: 44,
        height: 80,
        pins: [
            { name: 'positive', x: 15, y: 74, description: 'Positive lead (+)', number: '+' },
            { name: 'negative', x: 29, y: 74, description: 'Negative lead (−)', number: '−' },
        ],
    },
    'ceramic-capacitor': {
        id: 'ceramic-capacitor',
        name: 'Ceramic Disc Capacitor',
        width: 42,
        height: 70,
        pins: [
            { name: 'pin-1', x: 15, y: 64, description: 'Lead 1 (non-polarized)', number: '1' },
            { name: 'pin-2', x: 27, y: 64, description: 'Lead 2 (non-polarized)', number: '2' },
        ],
    },
    'diode-rectifier': {
        id: 'diode-rectifier',
        name: 'Rectifier Diode 1N4007',
        width: 80,
        height: 28,
        pins: [
            { name: 'anode', x: 7, y: 14, description: 'Anode (A)', number: 'A' },
            { name: 'cathode', x: 73, y: 14, description: 'Cathode (K) marked with silver stripe', number: 'K' },
        ],
    },
    'transistor-npn': {
        id: 'transistor-npn',
        name: 'NPN Transistor 2N2222',
        width: 46,
        height: 62,
        pins: [
            { name: 'E', x: 12, y: 56, description: 'Emitter (E)', number: 'E' },
            { name: 'B', x: 23, y: 56, description: 'Base (B)', number: 'B' },
            { name: 'C', x: 34, y: 56, description: 'Collector (C)', number: 'C' },
        ],
    },
    'mosfet-n-channel': {
        id: 'mosfet-n-channel',
        name: 'N-Channel MOSFET IRF540',
        width: 50,
        height: 72,
        pins: [
            { name: 'G', x: 14, y: 66, description: 'Gate (G)', number: 'G' },
            { name: 'D', x: 25, y: 66, description: 'Drain (D)', number: 'D' },
            { name: 'S', x: 36, y: 66, description: 'Source (S)', number: 'S' },
        ],
    },
    'power-regulator-7805': {
        id: 'power-regulator-7805',
        name: '5V Regulator LM7805',
        width: 50,
        height: 72,
        pins: [
            { name: 'VIN', x: 14, y: 66, description: 'Input Voltage (7V - 25V DC)', number: 'VIN' },
            { name: 'GND', x: 25, y: 66, description: 'Ground (0V)', number: 'GND' },
            { name: 'VOUT', x: 36, y: 66, description: 'Regulated 5V Output', number: 'VOUT' },
        ],
    },
    'ic-555': {
        id: 'ic-555',
        name: 'NE555 Timer IC',
        width: 70,
        height: 88,
        pins: [
            { name: 'GND', x: 6, y: 18, description: 'Pin 1: Ground (GND)', number: '1' },
            { name: 'TRIG', x: 6, y: 36, description: 'Pin 2: Trigger (TRIG)', number: '2' },
            { name: 'OUT', x: 6, y: 54, description: 'Pin 3: Output (OUT)', number: '3' },
            { name: 'RESET', x: 6, y: 72, description: 'Pin 4: Reset (Active Low)', number: '4' },
            { name: 'CTRL', x: 64, y: 72, description: 'Pin 5: Control Voltage (CV)', number: '5' },
            { name: 'THRESH', x: 64, y: 54, description: 'Pin 6: Threshold (THRES)', number: '6' },
            { name: 'DISCH', x: 64, y: 36, description: 'Pin 7: Discharge (DISCH)', number: '7' },
            { name: 'VCC', x: 64, y: 18, description: 'Pin 8: Supply Voltage (+VCC)', number: '8' },
        ],
    },
    'ic-op-amp': {
        id: 'ic-op-amp',
        name: 'LM358 Dual Op-Amp',
        width: 70,
        height: 88,
        pins: [
            { name: 'OUT', x: 6, y: 18, description: 'Pin 1: Output 1', number: '1' },
            { name: 'IN-', x: 6, y: 36, description: 'Pin 2: Inverting Input 1 (−)', number: '2' },
            { name: 'IN+', x: 6, y: 54, description: 'Pin 3: Non-Inverting Input 1 (+)', number: '3' },
            { name: 'VEE', x: 6, y: 72, description: 'Pin 4: Negative Supply / Ground', number: '4' },
            { name: 'IN2+', x: 64, y: 72, description: 'Pin 5: Non-Inverting Input 2 (+)', number: '5' },
            { name: 'IN2-', x: 64, y: 54, description: 'Pin 6: Inverting Input 2 (−)', number: '6' },
            { name: 'OUT2', x: 64, y: 36, description: 'Pin 7: Output 2', number: '7' },
            { name: 'VCC', x: 64, y: 18, description: 'Pin 8: Positive Supply (+VCC)', number: '8' },
        ],
    },
    'motor-dc': {
        id: 'motor-dc',
        name: 'Toy DC Motor',
        width: 86,
        height: 104,
        pins: [
            { name: 'terminal-1', x: 26, y: 96, description: 'Terminal 1 (+)', number: '1' },
            { name: 'terminal-2', x: 60, y: 96, description: 'Terminal 2 (−)', number: '2' },
        ],
    },
    'board-raspberry-pi-pico': {
        id: 'board-raspberry-pi-pico',
        name: 'Raspberry Pi Pico RP2040',
        width: 124,
        height: 284,
        pins: [
            // Left side pins (top to bottom: 1..20)
            { name: 'GP0', x: 8, y: 50, description: 'Pin 1: GP0 (UART0 TX / I2C0 SDA)', number: '1' },
            { name: 'GP1', x: 8, y: 61, description: 'Pin 2: GP1 (UART0 RX / I2C0 SCL)', number: '2' },
            { name: 'GND', x: 8, y: 72, description: 'Pin 3: Ground', number: '3' },
            { name: 'GP2', x: 8, y: 83, description: 'Pin 4: GP2 (SPI0 SCK / I2C1 SDA)', number: '4' },
            { name: 'GP3', x: 8, y: 94, description: 'Pin 5: GP3 (SPI0 TX / I2C1 SCL)', number: '5' },
            { name: 'GP4', x: 8, y: 105, description: 'Pin 6: GP4 (UART1 TX / SPI0 RX)', number: '6' },
            { name: 'GP5', x: 8, y: 116, description: 'Pin 7: GP5 (UART1 RX / SPI0 CSn)', number: '7' },
            { name: 'GND2', x: 8, y: 127, description: 'Pin 8: Ground', number: '8' },
            { name: 'GP6', x: 8, y: 138, description: 'Pin 9: GP6 (SPI0 SCK / I2C1 SDA)', number: '9' },
            { name: 'GP7', x: 8, y: 149, description: 'Pin 10: GP7 (SPI0 TX / I2C1 SCL)', number: '10' },
            { name: 'GP8', x: 8, y: 160, description: 'Pin 11: GP8 (UART1 TX / I2C0 SDA)', number: '11' },
            { name: 'GP9', x: 8, y: 171, description: 'Pin 12: GP9 (UART1 RX / I2C0 SCL)', number: '12' },
            { name: 'GND3', x: 8, y: 182, description: 'Pin 13: Ground', number: '13' },
            { name: 'GP10', x: 8, y: 193, description: 'Pin 14: GP10 (SPI1 SCK)', number: '14' },
            { name: 'GP11', x: 8, y: 204, description: 'Pin 15: GP11 (SPI1 TX)', number: '15' },
            { name: 'GP12', x: 8, y: 215, description: 'Pin 16: GP12 (SPI1 RX)', number: '16' },
            { name: 'GP13', x: 8, y: 226, description: 'Pin 17: GP13 (SPI1 CSn)', number: '17' },
            { name: 'GND4', x: 8, y: 237, description: 'Pin 18: Ground', number: '18' },
            { name: 'GP14', x: 8, y: 248, description: 'Pin 19: GP14 (SPI1 SCK)', number: '19' },
            { name: 'GP15', x: 8, y: 259, description: 'Pin 20: GP15 (SPI1 TX)', number: '20' },

            // Right side pins (bottom to top: 21..40)
            { name: 'GP16', x: 116, y: 259, description: 'Pin 21: GP16 (SPI0 RX)', number: '21' },
            { name: 'GP17', x: 116, y: 248, description: 'Pin 22: GP17 (SPI0 CSn)', number: '22' },
            { name: 'GND5', x: 116, y: 237, description: 'Pin 23: Ground', number: '23' },
            { name: 'GP18', x: 116, y: 226, description: 'Pin 24: GP18 (SPI0 SCK)', number: '24' },
            { name: 'GP19', x: 116, y: 215, description: 'Pin 25: GP19 (SPI0 TX)', number: '25' },
            { name: 'GP20', x: 116, y: 204, description: 'Pin 26: GP20 (I2C0 SDA)', number: '26' },
            { name: 'GP21', x: 116, y: 193, description: 'Pin 27: GP21 (I2C0 SCL)', number: '27' },
            { name: 'GND6', x: 116, y: 182, description: 'Pin 28: Ground', number: '28' },
            { name: 'GP22', x: 116, y: 171, description: 'Pin 29: GP22', number: '29' },
            { name: 'RUN', x: 116, y: 160, description: 'Pin 30: RUN / Reset', number: '30' },
            { name: 'GP26', x: 116, y: 149, description: 'Pin 31: GP26 / ADC0', number: '31' },
            { name: 'GP27', x: 116, y: 138, description: 'Pin 32: GP27 / ADC1', number: '32' },
            { name: 'GND7', x: 116, y: 127, description: 'Pin 33: AGND (Analog Ground)', number: '33' },
            { name: 'GP28', x: 116, y: 116, description: 'Pin 34: GP28 / ADC2', number: '34' },
            { name: 'ADC_VREF', x: 116, y: 105, description: 'Pin 35: ADC VREF (3.0V)', number: '35' },
            { name: '3V3', x: 116, y: 94, description: 'Pin 36: 3V3(OUT)', number: '36' },
            { name: '3V3_EN', x: 116, y: 83, description: 'Pin 37: 3V3_EN', number: '37' },
            { name: 'GND8', x: 116, y: 72, description: 'Pin 38: Ground', number: '38' },
            { name: 'VSYS', x: 116, y: 61, description: 'Pin 39: VSYS (1.8V - 5.5V)', number: '39' },
            { name: 'VBUS', x: 116, y: 50, description: 'Pin 40: VBUS (USB 5V Supply)', number: '40' },
        ],
    },
};

export function isCustom2DModel(componentId: string): boolean {
    return Boolean(customModelRegistry[componentId]);
}

export function getCustomModelSpec(componentId: string): CustomModelSpec | null {
    return customModelRegistry[componentId] ?? null;
}

interface Custom2DModelProps {
    componentId: string;
    properties: Record<string, string>;
    onMetrics: (metrics: WokwiModelMetrics) => void;
    style?: CSSProperties;
    preview?: boolean;
    interactive?: boolean;
}

export default function Custom2DModel({
    componentId,
    properties,
    onMetrics,
    style,
    preview = false,
    interactive = false,
}: Custom2DModelProps) {
    const spec = getCustomModelSpec(componentId);
    const uniqueId = useId().replace(/[^a-zA-Z0-9_-]/g, '');
    const [motorRunning, setMotorRunning] = useState(false);
    const [batteryActive, setBatteryActive] = useState(true);

    useEffect(() => {
        if (!spec || preview) return;
        onMetrics({
            width: spec.width,
            height: spec.height,
            pins: spec.pins,
        });
    }, [spec, onMetrics, preview]);

    if (!spec) return null;

    const outerStyle: CSSProperties = preview
        ? {
            display: 'block',
            width: spec.width,
            height: spec.height,
            transform: `scale(${Math.min(0.42, 56 / Math.max(spec.width, spec.height))})`,
            transformOrigin: 'center center',
            pointerEvents: 'none',
        }
        : {
            display: 'block',
            position: 'absolute',
            left: 0,
            top: 0,
            width: spec.width,
            height: spec.height,
            pointerEvents: interactive ? 'auto' : 'none',
            ...style,
        };

    const renderArtwork = () => {
        switch (componentId) {
            case 'battery-9v': {
                return (
                    <svg
                        width={spec.width}
                        height={spec.height}
                        viewBox={`0 0 ${spec.width} ${spec.height}`}
                        onClick={() => interactive && setBatteryActive((prev) => !prev)}
                        style={{ cursor: interactive ? 'pointer' : 'default' }}
                    >
                        <defs>
                            <linearGradient id={`grad-bat-${uniqueId}`} x1="0" y1="0" x2="1" y2="0">
                                <stop offset="0%" stopColor="#1e242b" />
                                <stop offset="50%" stopColor="#2c343f" />
                                <stop offset="100%" stopColor="#181d23" />
                            </linearGradient>
                            <linearGradient id={`grad-gold-${uniqueId}`} x1="0" y1="0" x2="1" y2="0">
                                <stop offset="0%" stopColor="#c59124" />
                                <stop offset="60%" stopColor="#e5b23d" />
                                <stop offset="100%" stopColor="#b47e17" />
                            </linearGradient>
                            <linearGradient id={`grad-metal-${uniqueId}`} x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor="#e2e8f0" />
                                <stop offset="100%" stopColor="#94a3b8" />
                            </linearGradient>
                            <filter id={`shadow-${uniqueId}`}>
                                <feDropShadow dx="0" dy="3" stdDeviation="3" floodColor="#0f172a" floodOpacity="0.25" />
                            </filter>
                        </defs>
                        {/* Terminals at top */}
                        {/* Negative snap (hexagon) */}
                        <polygon points="23,3 29,6 29,18 23,21 17,18 17,6" fill={`url(#grad-metal-${uniqueId})`} stroke="#475569" strokeWidth="1.2" />
                        <circle cx="23" cy="12" r="3" fill="#334155" />
                        {/* Positive snap (circle stud) */}
                        <circle cx="49" cy="12" r="6.5" fill={`url(#grad-metal-${uniqueId})`} stroke="#475569" strokeWidth="1.2" />
                        <circle cx="49" cy="12" r="2.5" fill="#e2e8f0" />

                        {/* Battery Body */}
                        <rect x="4" y="24" width="64" height="88" rx="6" fill={`url(#grad-bat-${uniqueId})`} stroke="#334155" strokeWidth="1" filter={`url(#shadow-${uniqueId})`} />
                        {/* Metallic Top Band */}
                        <rect x="4" y="24" width="64" height="24" rx="6" fill={`url(#grad-gold-${uniqueId})`} />
                        <rect x="4" y="42" width="64" height="6" fill="#b47e17" />

                        {/* Labels */}
                        <text x="36" y="38" textAnchor="middle" fill="#1e242b" fontSize="12" fontWeight="900" fontFamily="sans-serif">9V</text>
                        <text x="36" y="58" textAnchor="middle" fill="#f8fafc" fontSize="7.5" fontWeight="700" letterSpacing="0.8" fontFamily="sans-serif">ALKALINE</text>
                        <text x="36" y="69" textAnchor="middle" fill="#94a3b8" fontSize="6.5" fontWeight="600" fontFamily="sans-serif">POWER CELL</text>

                        {/* Polarity symbols */}
                        <text x="23" y="85" textAnchor="middle" fill="#60a5fa" fontSize="13" fontWeight="bold">−</text>
                        <text x="49" y="86" textAnchor="middle" fill="#f87171" fontSize="13" fontWeight="bold">+</text>

                        {/* Active power indicator LED */}
                        <circle cx="36" cy="98" r="3" fill={batteryActive ? '#22c55e' : '#64748b'} stroke="#0f172a" strokeWidth="1" />
                        {batteryActive && <circle cx="36" cy="98" r="5" fill="none" stroke="#22c55e" strokeWidth="1" opacity="0.6" />}
                    </svg>
                );
            }

            case 'battery-aa': {
                return (
                    <svg width={spec.width} height={spec.height} viewBox={`0 0 ${spec.width} ${spec.height}`}>
                        <defs>
                            <linearGradient id={`grad-aa-casing-${uniqueId}`} x1="0" y1="0" x2="1" y2="0">
                                <stop offset="0%" stopColor="#1e293b" />
                                <stop offset="100%" stopColor="#0f172a" />
                            </linearGradient>
                            <linearGradient id={`grad-aa-cell-${uniqueId}`} x1="0" y1="0" x2="1" y2="0">
                                <stop offset="0%" stopColor="#2563eb" />
                                <stop offset="60%" stopColor="#60a5fa" />
                                <stop offset="100%" stopColor="#1d4ed8" />
                            </linearGradient>
                        </defs>
                        {/* Battery Holder Body */}
                        <rect x="4" y="6" width="74" height="84" rx="5" fill={`url(#grad-aa-casing-${uniqueId})`} stroke="#334155" strokeWidth="1.5" />
                        {/* Two AA Cells */}
                        <rect x="9" y="11" width="30" height="74" rx="4" fill={`url(#grad-aa-cell-${uniqueId})`} />
                        <rect x="43" y="11" width="30" height="74" rx="4" fill={`url(#grad-aa-cell-${uniqueId})`} />
                        {/* Nipple Caps */}
                        <rect x="20" y="8" width="8" height="4" rx="1.5" fill="#cbd5e1" />
                        <rect x="54" y="8" width="8" height="4" rx="1.5" fill="#cbd5e1" />
                        {/* Cell Text */}
                        <text x="24" y="48" textAnchor="middle" fill="#fff" fontSize="9" fontWeight="bold" transform="rotate(-90 24 48)">1.5V AA</text>
                        <text x="58" y="48" textAnchor="middle" fill="#fff" fontSize="9" fontWeight="bold" transform="rotate(-90 58 48)">1.5V AA</text>

                        {/* Wire Leads at bottom */}
                        <path d="M 25 90 Q 25 96 25 96" stroke="#ef4444" strokeWidth="3" strokeLinecap="round" fill="none" />
                        <path d="M 57 90 Q 57 96 57 96" stroke="#1e293b" strokeWidth="3" strokeLinecap="round" fill="none" />
                        <circle cx="25" cy="96" r="3.5" fill="#ef4444" stroke="#fff" strokeWidth="1" />
                        <circle cx="57" cy="96" r="3.5" fill="#1e293b" stroke="#fff" strokeWidth="1" />
                    </svg>
                );
            }

            case 'battery-coin-cr2032': {
                return (
                    <svg width={spec.width} height={spec.height} viewBox={`0 0 ${spec.width} ${spec.height}`}>
                        <defs>
                            <radialGradient id={`grad-coin-${uniqueId}`} cx="35%" cy="35%" r="65%">
                                <stop offset="0%" stopColor="#f8fafc" />
                                <stop offset="60%" stopColor="#cbd5e1" />
                                <stop offset="100%" stopColor="#94a3b8" />
                            </radialGradient>
                        </defs>
                        <circle cx="33" cy="33" r="30" fill={`url(#grad-coin-${uniqueId})`} stroke="#64748b" strokeWidth="1.5" />
                        <circle cx="33" cy="33" r="26" fill="none" stroke="#e2e8f0" strokeWidth="0.8" strokeDasharray="3 2" />
                        <text x="33" y="27" textAnchor="middle" fill="#334155" fontSize="8" fontWeight="bold" fontFamily="sans-serif">+ CR2032</text>
                        <text x="33" y="38" textAnchor="middle" fill="#475569" fontSize="7" fontWeight="600" fontFamily="sans-serif">3V LITHIUM</text>
                        {/* Terminals */}
                        <circle cx="14" cy="33" r="3" fill="#475569" stroke="#fff" strokeWidth="1" />
                        <circle cx="52" cy="33" r="3" fill="#2563eb" stroke="#fff" strokeWidth="1" />
                    </svg>
                );
            }

            case 'electrolytic-capacitor':
            case 'capacitor': {
                const capValue = properties.capacitance || '100µF';
                return (
                    <svg width={spec.width} height={spec.height} viewBox={`0 0 ${spec.width} ${spec.height}`}>
                        <defs>
                            <linearGradient id={`grad-cap-${uniqueId}`} x1="0" y1="0" x2="1" y2="0">
                                <stop offset="0%" stopColor="#1e3a8a" />
                                <stop offset="45%" stopColor="#2563eb" />
                                <stop offset="85%" stopColor="#1d4ed8" />
                                <stop offset="100%" stopColor="#172554" />
                            </linearGradient>
                            <linearGradient id={`grad-lead-${uniqueId}`} x1="0" y1="0" x2="1" y2="0">
                                <stop offset="0%" stopColor="#e2e8f0" />
                                <stop offset="100%" stopColor="#94a3b8" />
                            </linearGradient>
                        </defs>
                        {/* Wire Leads */}
                        <line x1="15" y1="58" x2="15" y2="74" stroke={`url(#grad-lead-${uniqueId})`} strokeWidth="2.4" strokeLinecap="round" />
                        <line x1="29" y1="58" x2="29" y2="74" stroke={`url(#grad-lead-${uniqueId})`} strokeWidth="2.4" strokeLinecap="round" />

                        {/* Canister Body */}
                        <rect x="7" y="6" width="30" height="54" rx="4" fill={`url(#grad-cap-${uniqueId})`} stroke="#1e293b" strokeWidth="1" />
                        {/* Top metallic relief vent */}
                        <ellipse cx="22" cy="9" rx="13" ry="3.5" fill="#cbd5e1" stroke="#94a3b8" strokeWidth="0.8" />
                        <path d="M 16 9 L 28 9 M 22 6 L 22 12" stroke="#64748b" strokeWidth="0.7" />

                        {/* Negative Stripe on right */}
                        <rect x="26" y="12" width="9" height="48" fill="#e2e8f0" opacity="0.92" />
                        <text x="30.5" y="24" textAnchor="middle" fill="#0f172a" fontSize="7" fontWeight="bold">−</text>
                        <text x="30.5" y="38" textAnchor="middle" fill="#0f172a" fontSize="7" fontWeight="bold">−</text>
                        <text x="30.5" y="52" textAnchor="middle" fill="#0f172a" fontSize="7" fontWeight="bold">−</text>

                        {/* Capacitance Label */}
                        <text x="17" y="34" textAnchor="middle" fill="#fff" fontSize="6.5" fontWeight="bold" fontFamily="sans-serif" transform="rotate(-90 17 34)">{capValue}</text>
                    </svg>
                );
            }

            case 'ceramic-capacitor': {
                return (
                    <svg width={spec.width} height={spec.height} viewBox={`0 0 ${spec.width} ${spec.height}`}>
                        <defs>
                            <radialGradient id={`grad-ceramic-${uniqueId}`} cx="40%" cy="35%" r="60%">
                                <stop offset="0%" stopColor="#fed7aa" />
                                <stop offset="65%" stopColor="#f97316" />
                                <stop offset="100%" stopColor="#c2410c" />
                            </radialGradient>
                        </defs>
                        {/* Leads */}
                        <line x1="15" y1="42" x2="15" y2="64" stroke="#cbd5e1" strokeWidth="2.2" strokeLinecap="round" />
                        <line x1="27" y1="42" x2="27" y2="64" stroke="#cbd5e1" strokeWidth="2.2" strokeLinecap="round" />
                        {/* Disc Body */}
                        <circle cx="21" cy="24" r="17" fill={`url(#grad-ceramic-${uniqueId})`} stroke="#9a3412" strokeWidth="1" />
                        <text x="21" y="27" textAnchor="middle" fill="#431407" fontSize="8" fontWeight="bold" fontFamily="sans-serif">104</text>
                    </svg>
                );
            }

            case 'diode-rectifier': {
                return (
                    <svg width={spec.width} height={spec.height} viewBox={`0 0 ${spec.width} ${spec.height}`}>
                        <defs>
                            <linearGradient id={`grad-diode-${uniqueId}`} x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor="#334155" />
                                <stop offset="50%" stopColor="#0f172a" />
                                <stop offset="100%" stopColor="#1e293b" />
                            </linearGradient>
                        </defs>
                        {/* Leads */}
                        <line x1="7" y1="14" x2="22" y2="14" stroke="#cbd5e1" strokeWidth="2.4" strokeLinecap="round" />
                        <line x1="58" y1="14" x2="73" y2="14" stroke="#cbd5e1" strokeWidth="2.4" strokeLinecap="round" />
                        {/* Body */}
                        <rect x="22" y="5" width="36" height="18" rx="3" fill={`url(#grad-diode-${uniqueId})`} stroke="#020617" strokeWidth="1" />
                        {/* Silver Cathode Band */}
                        <rect x="50" y="5" width="6" height="18" fill="#e2e8f0" />
                        <text x="36" y="16" textAnchor="middle" fill="#94a3b8" fontSize="5.5" fontWeight="bold" fontFamily="sans-serif">1N4007</text>
                    </svg>
                );
            }

            case 'transistor-npn': {
                return (
                    <svg width={spec.width} height={spec.height} viewBox={`0 0 ${spec.width} ${spec.height}`}>
                        <defs>
                            <linearGradient id={`grad-to92-${uniqueId}`} x1="0" y1="0" x2="1" y2="0">
                                <stop offset="0%" stopColor="#1e293b" />
                                <stop offset="60%" stopColor="#334155" />
                                <stop offset="100%" stopColor="#0f172a" />
                            </linearGradient>
                        </defs>
                        {/* 3 Leads */}
                        <line x1="12" y1="36" x2="12" y2="56" stroke="#cbd5e1" strokeWidth="2" strokeLinecap="round" />
                        <line x1="23" y1="36" x2="23" y2="56" stroke="#cbd5e1" strokeWidth="2" strokeLinecap="round" />
                        <line x1="34" y1="36" x2="34" y2="56" stroke="#cbd5e1" strokeWidth="2" strokeLinecap="round" />
                        {/* TO-92 Body (D-shape) */}
                        <path d="M 8 10 Q 23 2 38 10 L 38 34 L 8 34 Z" fill={`url(#grad-to92-${uniqueId})`} stroke="#0f172a" strokeWidth="1" />
                        <text x="23" y="24" textAnchor="middle" fill="#e2e8f0" fontSize="6.5" fontWeight="bold" fontFamily="sans-serif">2N2222</text>
                        {/* Lead Labels */}
                        <text x="12" y="48" textAnchor="middle" fill="#94a3b8" fontSize="5.5" fontWeight="bold">E</text>
                        <text x="23" y="48" textAnchor="middle" fill="#94a3b8" fontSize="5.5" fontWeight="bold">B</text>
                        <text x="34" y="48" textAnchor="middle" fill="#94a3b8" fontSize="5.5" fontWeight="bold">C</text>
                    </svg>
                );
            }

            case 'mosfet-n-channel':
            case 'power-regulator-7805': {
                const isReg = componentId === 'power-regulator-7805';
                const label = isReg ? 'LM7805' : 'IRF540';
                const pinLabels = isReg ? ['VIN', 'GND', 'OUT'] : ['G', 'D', 'S'];
                return (
                    <svg width={spec.width} height={spec.height} viewBox={`0 0 ${spec.width} ${spec.height}`}>
                        <defs>
                            <linearGradient id={`grad-metal-tab-${uniqueId}`} x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor="#f1f5f9" />
                                <stop offset="100%" stopColor="#94a3b8" />
                            </linearGradient>
                            <linearGradient id={`grad-to220-${uniqueId}`} x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor="#334155" />
                                <stop offset="100%" stopColor="#0f172a" />
                            </linearGradient>
                        </defs>
                        {/* Metal Heat Sink Tab */}
                        <rect x="9" y="4" width="32" height="18" rx="2" fill={`url(#grad-metal-tab-${uniqueId})`} stroke="#64748b" strokeWidth="1" />
                        <circle cx="25" cy="13" r="4.5" fill="#e2e8f0" stroke="#64748b" strokeWidth="0.8" />

                        {/* 3 Leads */}
                        <line x1="14" y1="46" x2="14" y2="66" stroke="#cbd5e1" strokeWidth="2.2" strokeLinecap="round" />
                        <line x1="25" y1="46" x2="25" y2="66" stroke="#cbd5e1" strokeWidth="2.2" strokeLinecap="round" />
                        <line x1="36" y1="46" x2="36" y2="66" stroke="#cbd5e1" strokeWidth="2.2" strokeLinecap="round" />

                        {/* Plastic Encapsulation Body */}
                        <rect x="7" y="16" width="36" height="32" rx="3" fill={`url(#grad-to220-${uniqueId})`} stroke="#020617" strokeWidth="1" />
                        <text x="25" y="34" textAnchor="middle" fill="#f8fafc" fontSize="7.5" fontWeight="bold" fontFamily="sans-serif">{label}</text>

                        {/* Pin designation */}
                        <text x="14" y="58" textAnchor="middle" fill="#64748b" fontSize="5" fontWeight="bold">{pinLabels[0]}</text>
                        <text x="25" y="58" textAnchor="middle" fill="#64748b" fontSize="5" fontWeight="bold">{pinLabels[1]}</text>
                        <text x="36" y="58" textAnchor="middle" fill="#64748b" fontSize="5" fontWeight="bold">{pinLabels[2]}</text>
                    </svg>
                );
            }

            case 'ic-555':
            case 'ic-op-amp': {
                const label = componentId === 'ic-555' ? 'NE555' : 'LM358';
                return (
                    <svg width={spec.width} height={spec.height} viewBox={`0 0 ${spec.width} ${spec.height}`}>
                        <defs>
                            <linearGradient id={`grad-dip8-${uniqueId}`} x1="0" y1="0" x2="1" y2="0">
                                <stop offset="0%" stopColor="#1e293b" />
                                <stop offset="50%" stopColor="#334155" />
                                <stop offset="100%" stopColor="#1e293b" />
                            </linearGradient>
                        </defs>
                        {/* 8 DIP Leads */}
                        {[18, 36, 54, 72].map((y) => (
                            <g key={y}>
                                <line x1="6" y1={y} x2="16" y2={y} stroke="#cbd5e1" strokeWidth="3" strokeLinecap="round" />
                                <line x1="54" y1={y} x2="64" y2={y} stroke="#cbd5e1" strokeWidth="3" strokeLinecap="round" />
                            </g>
                        ))}
                        {/* DIP-8 IC Body */}
                        <rect x="15" y="8" width="40" height="72" rx="3" fill={`url(#grad-dip8-${uniqueId})`} stroke="#0f172a" strokeWidth="1.2" />
                        {/* Index Notch */}
                        <path d="M 31 8 A 4 4 0 0 0 39 8 Z" fill="#0f172a" />
                        {/* Pin 1 Dot */}
                        <circle cx="21" cy="18" r="2" fill="#64748b" />
                        {/* IC Label */}
                        <text x="35" y="48" textAnchor="middle" fill="#f8fafc" fontSize="8" fontWeight="bold" fontFamily="monospace" transform="rotate(-90 35 48)">{label}</text>
                    </svg>
                );
            }

            case 'motor-dc': {
                return (
                    <svg
                        width={spec.width}
                        height={spec.height}
                        viewBox={`0 0 ${spec.width} ${spec.height}`}
                        onClick={() => interactive && setMotorRunning((prev) => !prev)}
                        style={{ cursor: interactive ? 'pointer' : 'default' }}
                    >
                        <defs>
                            <linearGradient id={`grad-motor-${uniqueId}`} x1="0" y1="0" x2="1" y2="0">
                                <stop offset="0%" stopColor="#94a3b8" />
                                <stop offset="35%" stopColor="#f1f5f9" />
                                <stop offset="70%" stopColor="#cbd5e1" />
                                <stop offset="100%" stopColor="#64748b" />
                            </linearGradient>
                            <linearGradient id={`grad-brass-${uniqueId}`} x1="0" y1="0" x2="1" y2="0">
                                <stop offset="0%" stopColor="#d97706" />
                                <stop offset="50%" stopColor="#fbbf24" />
                                <stop offset="100%" stopColor="#b45309" />
                            </linearGradient>
                        </defs>
                        {/* Rotating Shaft at Top */}
                        <g style={motorRunning ? { transformOrigin: '43px 18px', animation: 'spin-motor 0.2s linear infinite' } : {}}>
                            <rect x="40" y="4" width="6" height="20" rx="2" fill={`url(#grad-brass-${uniqueId})`} stroke="#78350f" strokeWidth="0.8" />
                            <circle cx="43" cy="8" r="4.5" fill="#f59e0b" stroke="#78350f" strokeWidth="0.8" />
                            {motorRunning && (
                                <path d="M 39 8 L 47 8 M 43 4 L 43 12" stroke="#78350f" strokeWidth="1" />
                            )}
                        </g>

                        {/* Motor Front Collar */}
                        <rect x="29" y="20" width="28" height="8" rx="2" fill="#64748b" />
                        {/* Cylindrical Main Body */}
                        <rect x="15" y="26" width="56" height="60" rx="8" fill={`url(#grad-motor-${uniqueId})`} stroke="#475569" strokeWidth="1.2" />

                        {/* Motor Details */}
                        <line x1="20" y1="36" x2="66" y2="36" stroke="#94a3b8" strokeWidth="0.8" />
                        <line x1="20" y1="76" x2="66" y2="76" stroke="#94a3b8" strokeWidth="0.8" />
                        <text x="43" y="58" textAnchor="middle" fill="#334155" fontSize="7.5" fontWeight="bold" fontFamily="sans-serif">DC 3V-6V</text>

                        {/* Rear Terminal Solder Lugs */}
                        <rect x="23" y="86" width="6" height="10" rx="1.5" fill="#f59e0b" stroke="#78350f" strokeWidth="0.8" />
                        <rect x="57" y="86" width="6" height="10" rx="1.5" fill="#f59e0b" stroke="#78350f" strokeWidth="0.8" />
                        <circle cx="26" cy="96" r="2.2" fill="#0f172a" />
                        <circle cx="60" cy="96" r="2.2" fill="#0f172a" />

                        {/* Active indicator */}
                        {motorRunning && (
                            <text x="43" y="70" textAnchor="middle" fill="#16a34a" fontSize="6.5" fontWeight="bold">RUNNING</text>
                        )}
                    </svg>
                );
            }

            case 'board-raspberry-pi-pico': {
                return (
                    <svg width={spec.width} height={spec.height} viewBox={`0 0 ${spec.width} ${spec.height}`}>
                        <defs>
                            <linearGradient id={`grad-pico-pcb-${uniqueId}`} x1="0" y1="0" x2="1" y2="1">
                                <stop offset="0%" stopColor="#15803d" />
                                <stop offset="50%" stopColor="#166534" />
                                <stop offset="100%" stopColor="#14532d" />
                            </linearGradient>
                            <linearGradient id={`grad-usb-${uniqueId}`} x1="0" y1="0" x2="1" y2="0">
                                <stop offset="0%" stopColor="#cbd5e1" />
                                <stop offset="50%" stopColor="#f8fafc" />
                                <stop offset="100%" stopColor="#94a3b8" />
                            </linearGradient>
                        </defs>
                        {/* Pico Green PCB */}
                        <rect x="4" y="6" width="116" height="272" rx="7" fill={`url(#grad-pico-pcb-${uniqueId})`} stroke="#16a34a" strokeWidth="1.2" />

                        {/* Micro USB Port at top */}
                        <rect x="44" y="2" width="36" height="24" rx="3" fill={`url(#grad-usb-${uniqueId})`} stroke="#475569" strokeWidth="1" />
                        <rect x="52" y="14" width="20" height="8" rx="1.5" fill="#334155" />

                        {/* RP2040 Microcontroller Chip */}
                        <rect x="46" y="112" width="32" height="32" rx="3" fill="#1e293b" stroke="#0f172a" strokeWidth="1" />
                        <circle cx="51" cy="117" r="1.5" fill="#64748b" />
                        <text x="62" y="130" textAnchor="middle" fill="#f8fafc" fontSize="5.5" fontWeight="bold" fontFamily="monospace">RP2040</text>

                        {/* BOOTSEL Button */}
                        <rect x="52" y="60" width="20" height="15" rx="3" fill="#cbd5e1" stroke="#64748b" strokeWidth="1" />
                        <circle cx="62" cy="67.5" r="4.5" fill="#f8fafc" stroke="#94a3b8" strokeWidth="0.8" />
                        <text x="62" y="83" textAnchor="middle" fill="#86efac" fontSize="5" fontWeight="bold" fontFamily="sans-serif">BOOTSEL</text>

                        {/* Onboard LED (GP25) */}
                        <rect x="36" y="58" width="6" height="9" rx="1.5" fill="#22c55e" stroke="#15803d" strokeWidth="0.8" />

                        {/* Raspberry Pi Pico branding */}
                        <text x="62" y="174" textAnchor="middle" fill="#bbf7d0" fontSize="7" fontWeight="bold" fontFamily="sans-serif">Raspberry Pi Pico</text>
                        <text x="62" y="184" textAnchor="middle" fill="#86efac" fontSize="5.5" fontWeight="600" fontFamily="sans-serif">RP2040 ARM Cortex-M0+</text>

                        {/* 40 Castellated Pin Pads */}
                        {spec.pins.map((pin) => (
                            <g key={pin.name}>
                                <circle cx={pin.x} cy={pin.y} r="3.2" fill="#f59e0b" stroke="#78350f" strokeWidth="0.7" />
                                <circle cx={pin.x} cy={pin.y} r="1.8" fill="#14532d" />
                            </g>
                        ))}
                    </svg>
                );
            }

            default:
                return null;
        }
    };

    return (
        <div className="custom-2d-model-wrapper" style={outerStyle}>
            {renderArtwork()}
        </div>
    );
}
