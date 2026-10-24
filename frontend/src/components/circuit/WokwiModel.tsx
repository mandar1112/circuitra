import { createElement, useEffect, useRef } from 'react';
import type { CSSProperties } from 'react';
import '@wokwi/elements';
import { getCustomModelSpec, isCustom2DModel } from './Custom2DModels';

export interface WokwiNativePin {
    name: string;
    x: number;
    y: number;
    description?: string;
    number?: string | number;
    /** Physical holes/pads that are internally connected (breadboard support). */
    netGroup?: string;
}

export interface WokwiModelMetrics {
    width: number;
    height: number;
    pins: WokwiNativePin[];
}

export interface WokwiModelSpec {
    tagName: string;
    scale: number;
    width: number;
    height: number;
    /** Maps native Wokwi pin labels to Circuitra's stable pin ids when they differ. */
    pinAliases?: Record<string, string>;
}

// Only tags exported by @wokwi/elements are listed here. New placements are restricted to
// these model IDs (plus Circuitra's custom breadboard). Legacy saved records may still need
// fallback rendering so an older project can be opened without discarding its data.
const modelSpecs: Record<string, WokwiModelSpec> = {
    resistor: { tagName: 'wokwi-resistor', scale: 1.65, width: 60, height: 13, pinAliases: { '1': 'pin-1', '2': 'pin-2' } },
    led: { tagName: 'wokwi-led', scale: 1.35, width: 40, height: 50, pinAliases: { A: 'anode', C: 'cathode' } },
    'rgb-led': { tagName: 'wokwi-rgb-led', scale: 1.8, width: 44, height: 60, pinAliases: { R: 'red', COM: 'common', G: 'green', B: 'blue' } },
    'push-button': { tagName: 'wokwi-pushbutton', scale: 1.75, width: 68, height: 52, pinAliases: { '1.l': 'pin-1', '2.l': 'pin-2', '1.r': 'pin-1b', '2.r': 'pin-2b' } },
    'board-arduino-uno': { tagName: 'wokwi-arduino-uno', scale: 0.82, width: 270, height: 205 },
    'board-arduino-mega': { tagName: 'wokwi-arduino-mega', scale: 0.78, width: 390, height: 205 },
    'board-arduino-nano': { tagName: 'wokwi-arduino-nano', scale: 1.15, width: 174, height: 68 },
    'board-esp32-devkit': { tagName: 'wokwi-esp32-devkit-v1', scale: 1, width: 107, height: 204 },
    'board-nano-rp2040-connect': { tagName: 'wokwi-nano-rp2040-connect', scale: 1, width: 150, height: 76 },
    'sensor-hc-sr04': { tagName: 'wokwi-hc-sr04', scale: 0.82, width: 170, height: 95 },
    'sensor-dht22': { tagName: 'wokwi-dht22', scale: 1.05, width: 57, height: 117, pinAliases: { SDA: 'DATA' } },
    'sensor-pir': { tagName: 'wokwi-pir-motion-sensor', scale: 0.9, width: 91, height: 93 },
    'sensor-photoresistor': { tagName: 'wokwi-photoresistor-sensor', scale: 1, width: 174, height: 62 },
    'sensor-ntc-temperature': { tagName: 'wokwi-ntc-temperature-sensor', scale: 1, width: 135, height: 72 },
    'sensor-gas': { tagName: 'wokwi-gas-sensor', scale: 1, width: 174, height: 62 },
    'sensor-flame': { tagName: 'wokwi-flame-sensor', scale: 1, width: 174, height: 62 },
    'sensor-heartbeat': { tagName: 'wokwi-heart-beat-sensor', scale: 1, width: 115, height: 76 },
    'sensor-hx711': { tagName: 'wokwi-hx711', scale: 1, width: 174, height: 62 },
    'sensor-mpu6050': { tagName: 'wokwi-mpu6050', scale: 1.1, width: 55, height: 55 },
    'sensor-big-sound': { tagName: 'wokwi-big-sound-sensor', scale: 1, width: 174, height: 62 },
    'sensor-small-sound': { tagName: 'wokwi-small-sound-sensor', scale: 1, width: 174, height: 62 },
    'servo-micro': { tagName: 'wokwi-servo', scale: 1.15, width: 65, height: 90, pinAliases: { 'V+': 'VCC', PWM: 'SIGNAL' } },
    'motor-stepper': { tagName: 'wokwi-stepper-motor', scale: 1, width: 100, height: 130 },
    'motor-biaxial-stepper': { tagName: 'wokwi-biaxial-stepper', scale: 1, width: 110, height: 110 },
    'display-lcd-1602': { tagName: 'wokwi-lcd1602', scale: 0.78, width: 300, height: 160 },
    'display-lcd-2004': { tagName: 'wokwi-lcd2004', scale: 0.78, width: 300, height: 160 },
    'display-oled-i2c': { tagName: 'wokwi-ssd1306', scale: 0.9, width: 150, height: 116 },
    'display-ili9341': { tagName: 'wokwi-ili9341', scale: 0.8, width: 320, height: 240 },
    'display-seven-segment': { tagName: 'wokwi-7segment', scale: 1.15, width: 52, height: 76, pinAliases: { 'COM.1': 'COM', 'COM.2': 'COM2' } },
    'display-led-bar-graph': { tagName: 'wokwi-led-bar-graph', scale: 1, width: 42, height: 105 },
    'display-led-ring': { tagName: 'wokwi-led-ring', scale: 1, width: 100, height: 100 },
    'display-neopixel': { tagName: 'wokwi-neopixel', scale: 1.2, width: 43, height: 43 },
    'display-neopixel-matrix': { tagName: 'wokwi-neopixel-matrix', scale: 1, width: 110, height: 110 },
    potentiometer: { tagName: 'wokwi-potentiometer', scale: 1.7, width: 39, height: 43, pinAliases: { GND: 'pin-1', SIG: 'wiper', VCC: 'pin-3' } },
    'slide-switch': { tagName: 'wokwi-slide-switch', scale: 1.9, width: 35, height: 40, pinAliases: { '1': 'pin-1', '2': 'pin-2', '3': 'pin-3' } },
    'input-dip-switch-8': { tagName: 'wokwi-dip-switch-8', scale: 1.15, width: 82, height: 45 },
    'input-analog-joystick': { tagName: 'wokwi-analog-joystick', scale: 1, width: 64, height: 85 },
    'input-membrane-keypad': { tagName: 'wokwi-membrane-keypad', scale: 0.85, width: 140, height: 160 },
    'input-ir-receiver': { tagName: 'wokwi-ir-receiver', scale: 1.1, width: 34, height: 48 },
    'input-rotary-dialer': { tagName: 'wokwi-rotary-dialer', scale: 0.62, width: 160, height: 295 },
    'input-ky040': { tagName: 'wokwi-ky-040', scale: 1, width: 76, height: 80 },
    'input-tilt-switch': { tagName: 'wokwi-tilt-switch', scale: 1.2, width: 45, height: 60 },
    'storage-microsd': { tagName: 'wokwi-microsd-card', scale: 1, width: 65, height: 78 },
    'rtc-ds1307': { tagName: 'wokwi-ds1307', scale: 1, width: 75, height: 65 },
    'buzzer-active': { tagName: 'wokwi-buzzer', scale: 1.1, width: 75, height: 95, pinAliases: { '1': 'positive', '2': 'negative' } },
    'pushbutton-6mm': { tagName: 'wokwi-pushbutton-6mm', scale: 1.6, width: 44, height: 44, pinAliases: { '1.l': 'pin-1', '2.l': 'pin-2', '1.r': 'pin-1b', '2.r': 'pin-2b' } },
    'slide-potentiometer': { tagName: 'wokwi-slide-potentiometer', scale: 1.1, width: 140, height: 40, pinAliases: { VCC: 'pin-3', SIG: 'wiper', GND: 'pin-1' } },
    'relay-module': { tagName: 'wokwi-ks2e-m-dc5', scale: 1.25, width: 80, height: 50, pinAliases: { COIL1: 'VCC', COIL2: 'GND', P1: 'COM', NO1: 'NO', NC1: 'NC' } },
    'board-franzininho': { tagName: 'wokwi-franzininho', scale: 1.1, width: 240, height: 110 },
    'input-ir-remote': { tagName: 'wokwi-ir-remote', scale: 0.9, width: 100, height: 210 },
};

export function getWokwiModelSpec(componentId: string): WokwiModelSpec | null {
    return modelSpecs[componentId] ?? null;
}

export function hasComponentModel(componentId: string): boolean {
    return Boolean(
        modelSpecs[componentId]
        || componentId === 'breadboard-half'
        || componentId === 'breadboard-full'
        || isCustom2DModel(componentId)
    );
}

export function getApproximateModelSize(componentId: string) {
    if (componentId === 'breadboard-half') return { width: 435, height: 278 };
    if (componentId === 'breadboard-full') return { width: 765, height: 278 };
    const custom = getCustomModelSpec(componentId);
    if (custom) return { width: custom.width, height: custom.height };
    const spec = getWokwiModelSpec(componentId);
    if (!spec) return { width: 160, height: 80 };
    return { width: spec.width * spec.scale, height: spec.height * spec.scale };
}

interface HTMLElementWithPins extends HTMLElement {
    pinInfo?: WokwiNativePin[];
    updateComplete?: Promise<unknown>;
    value?: string | number;
    color?: string;
    label?: string;
    angle?: number;
}

interface WokwiModelProps {
    componentId: string;
    properties: Record<string, string>;
    onMetrics: (metrics: WokwiModelMetrics) => void;
    style?: CSSProperties;
    preview?: boolean;
}

/** Renders the actual Wokwi hardware web component and reports its native pin positions. */
export default function WokwiModel({ componentId, properties, onMetrics, style, preview = false }: WokwiModelProps) {
    const spec = getWokwiModelSpec(componentId);
    const elementRef = useRef<HTMLElementWithPins | null>(null);
    const lastSignatureRef = useRef('');

    useEffect(() => {
        const element = elementRef.current;
        if (!element || !spec || preview) return;
        let alive = true;
        let frame = 0;
        const publish = () => {
            if (!alive) return;
            const width = element.offsetWidth || spec.width;
            const height = element.offsetHeight || spec.height;
            const pins = Array.isArray(element.pinInfo) ? element.pinInfo : [];
            const safePins = pins.filter((pin) => pin && Number.isFinite(pin.x) && Number.isFinite(pin.y));
            const signature = JSON.stringify({ width, height, pins: safePins.map((pin) => [pin.name, pin.x, pin.y, pin.description, pin.netGroup]) });
            if (signature !== lastSignatureRef.current) {
                lastSignatureRef.current = signature;
                onMetrics({ width, height, pins: safePins });
            }
        };
        const schedulePublish = () => {
            cancelAnimationFrame(frame);
            frame = requestAnimationFrame(publish);
        };
        const ready = element.updateComplete;
        if (ready && typeof ready.then === 'function') void ready.then(schedulePublish, schedulePublish);
        else schedulePublish();
        const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(schedulePublish) : null;
        observer?.observe(element);
        element.addEventListener('pininfo-change', schedulePublish);
        return () => {
            alive = false;
            cancelAnimationFrame(frame);
            observer?.disconnect();
            element.removeEventListener('pininfo-change', schedulePublish);
        };
    }, [componentId, onMetrics, spec, preview]);

    useEffect(() => {
        const element = elementRef.current;
        if (!element || !spec) return;
        // Set Lit properties as properties (rather than attributes) so values match their types.
        const property = (name: string) => Object.entries(properties).find(([key]) => key.toLowerCase() === name.toLowerCase())?.[1];
        const resistance = property('resistance');
        const color = property('color');
        const angle = property('angle');
        const value = property('value');
        const distance = property('distance');
        const temperature = property('temperature');
        const humidity = property('humidity');

        if (componentId === 'resistor' && resistance) element.value = resistance;
        if ((componentId === 'led' || componentId === 'rgb-led' || componentId === 'push-button' || componentId === 'pushbutton-6mm') && color) {
            element.color = color.toLowerCase();
        }
        if (componentId === 'servo-micro' && angle) element.angle = Number(angle);
        if ((componentId === 'potentiometer' || componentId === 'slide-potentiometer') && value) {
            (element as HTMLElementWithPins & { value?: number }).value = Number(value);
        }
        if (componentId === 'sensor-hc-sr04' && distance) {
            (element as HTMLElementWithPins & { distance?: number }).distance = Number(distance);
        }
        if (componentId === 'sensor-dht22') {
            if (temperature) (element as HTMLElementWithPins & { temperature?: number }).temperature = Number(temperature);
            if (humidity) (element as HTMLElementWithPins & { humidity?: number }).humidity = Number(humidity);
        }
        if (componentId === 'display-lcd-1602') (element as HTMLElementWithPins & { pins?: string }).pins = 'full';
    }, [componentId, properties, spec]);

    if (!spec) return null;
    const visualStyle: CSSProperties = preview
        ? { display: 'block', transform: `scale(${Math.min(0.42, 52 / Math.max(spec.width, spec.height))})`, transformOrigin: 'center center', pointerEvents: 'none' }
        : { display: 'block', position: 'absolute', left: 0, top: 0, transform: `scale(${spec.scale})`, transformOrigin: 'top left' };

    return createElement(spec.tagName, {
        ref: elementRef,
        class: 'wokwi-native-model',
        style: { ...visualStyle, ...(preview ? style : {}) },
        'aria-label': componentId,
    });
}

/** Converts native model pin labels to stable IDs used in the saved Circuitra graph. */
export function getCircuitPinId(componentId: string, nativePinName: string, existingPinIds: string[], usedIds: Set<string>): string {
    const spec = getWokwiModelSpec(componentId);
    let candidate = spec?.pinAliases?.[nativePinName] ?? nativePinName;

    if (componentId === 'board-arduino-uno') {
        if (/^\d+$/.test(nativePinName)) candidate = `D${nativePinName}`;
        if (nativePinName === '3.3V') candidate = '3V3';
        if (nativePinName === 'GND.1') candidate = 'GND';
        if (nativePinName === 'GND.2') candidate = 'GND2';
        if (nativePinName === 'GND.3') candidate = 'GND3';
        if (nativePinName === 'VIN') candidate = 'VIN';
    }
    if (componentId === 'board-arduino-mega') {
        if (/^\d+$/.test(nativePinName)) candidate = `D${nativePinName}`;
        if (nativePinName === '3.3V') candidate = '3V3';
        if (nativePinName === '5V.1') candidate = '5V';
        if (nativePinName === '5V.2') candidate = '5V2';
        if (nativePinName === 'GND.1') candidate = 'GND';
        if (nativePinName === 'GND.2') candidate = 'GND2';
        if (nativePinName === 'GND.3') candidate = 'GND3';
        if (nativePinName === 'GND.4') candidate = 'GND4';
        if (nativePinName === 'GND.5') candidate = 'GND5';
    }
    if (componentId === 'board-arduino-nano') {
        if (/^\d+$/.test(nativePinName)) candidate = `D${nativePinName}`;
        if (nativePinName.startsWith('A') && /^A\d+$/.test(nativePinName)) candidate = nativePinName;
        if (nativePinName === '3.3V') candidate = '3V3';
        if (nativePinName === 'GND.1') candidate = 'GND';
        if (nativePinName === 'GND.2') candidate = 'GND2';
        if (nativePinName === 'GND.3') candidate = 'GND3';
        if (nativePinName === '5V.2') candidate = '5V2';
        if (/^\d+\.2$/.test(nativePinName)) candidate = `D${nativePinName.replace('.2', '')}b`;
    }
    if (componentId === 'board-esp32-devkit') {
        if (/^D\d+$/.test(nativePinName)) candidate = `GPIO${nativePinName.slice(1)}`;
        const aliases: Record<string, string> = { VN: 'GPIO39', VP: 'GPIO36', RX2: 'GPIO16', TX2: 'GPIO17', RX0: 'GPIO3', TX0: 'GPIO1', '3V3': '3V3', 'GND.1': 'GND', 'GND.2': 'GND2', VIN: 'VIN', EN: 'EN' };
        candidate = aliases[nativePinName] ?? candidate;
    }
    if (componentId === 'board-esp32-devkit' && /^D\d+$/.test(nativePinName)) candidate = `GPIO${nativePinName.slice(1)}`;
    if (componentId === 'display-oled-i2c' && nativePinName === 'VCC') candidate = 'VCC';
    if (componentId === 'display-seven-segment' && nativePinName === 'DP') candidate = 'DP';

    const found = existingPinIds.includes(candidate) ? candidate : existingPinIds.find((id) => id.toLowerCase() === candidate.toLowerCase());
    if (found && !usedIds.has(found)) {
        usedIds.add(found);
        return found;
    }
    // Repeated physical contacts (e.g. multiple GND pads) need stable, distinct anchors on the model.
    const sanitized = candidate === nativePinName ? nativePinName.replace(/[^a-zA-Z0-9_.+-]/g, '_') : candidate;
    let unique = found ? `${found}@${nativePinName}` : `wokwi:${sanitized}`;
    let suffix = 2;
    while (usedIds.has(unique)) unique = `${found ?? `wokwi:${sanitized}`}#${suffix++}`;
    usedIds.add(unique);
    return unique;
}
