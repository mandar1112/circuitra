import { useEffect, useMemo, useId } from 'react';
import type { CSSProperties } from 'react';
import type { WokwiModelMetrics, WokwiNativePin } from './WokwiModel';

interface BreadboardModelProps {
    componentId: string;
    onMetrics: (metrics: WokwiModelMetrics) => void;
    preview?: boolean;
}

interface Hole extends WokwiNativePin {
    netGroup: string;
}

const ROW_SPACING = 11;
const FIRST_ROW_X = 58;
const OUTER_MARGIN = 58;
const BOARD_HEIGHT = 278;
const TERMINAL_Y: Record<string, number> = {
    A: 78, B: 89, C: 100, D: 111, E: 122,
    F: 155, G: 166, H: 177, I: 188, J: 199,
};
const RAILS = [
    { name: 'TOP-PLUS', y: 28, polarity: '+', color: '#e34250' },
    { name: 'TOP-MINUS', y: 42, polarity: '−', color: '#2878d0' },
    { name: 'BOTTOM-PLUS', y: 232, polarity: '+', color: '#e34250' },
    { name: 'BOTTOM-MINUS', y: 246, polarity: '−', color: '#2878d0' },
] as const;

function createBreadboardLayout(componentId: string) {
    const rowCount = componentId === 'breadboard-full' ? 60 : 30;
    const width = FIRST_ROW_X + (rowCount - 1) * ROW_SPACING + OUTER_MARGIN;
    const height = BOARD_HEIGHT;
    const holes: Hole[] = [];
    const pins: WokwiNativePin[] = [];
    const columns = Object.keys(TERMINAL_Y);
    const half = Math.ceil(rowCount / 2);

    for (let row = 1; row <= rowCount; row += 1) {
        const x = FIRST_ROW_X + (row - 1) * ROW_SPACING;
        const halfLabel = row <= half ? 'left' : 'right';
        for (const column of columns) {
            const upperBank = ['A', 'B', 'C', 'D', 'E'].includes(column);
            const side = upperBank ? 'upper' : 'lower';
            const pin: Hole = {
                name: `${column}${row}`,
                x,
                y: TERMINAL_Y[column],
                number: `${column}${row}`,
                description: `Breadboard hole ${column}${row}; connected to the other four holes in row ${row} of the ${side} terminal strip`,
                netGroup: `terminal-${side}-row-${row}`,
            };
            pins.push(pin);
            holes.push(pin);
        }

        for (const rail of RAILS) {
            const pin: Hole = {
                name: `RAIL-${rail.name}-${row}`,
                x,
                y: rail.y,
                number: `${rail.polarity}${row}`,
                description: `${rail.name.toLowerCase().replace('-', ' ')} power rail, position ${row}`,
                // Most solderless boards split the buses near their midpoint; model that explicitly.
                netGroup: `rail-${rail.name.toLowerCase()}-${halfLabel}`,
            };
            pins.push(pin);
            holes.push(pin);
        }
    }

    return { width, height, pins, holes, rowCount };
}

/** Top-down, 2D breadboard with individually addressable terminal and power-rail holes. */
export default function BreadboardModel({ componentId, onMetrics, preview = false }: BreadboardModelProps) {
    const layout = useMemo(() => createBreadboardLayout(componentId), [componentId]);
    const modelId = useId().replace(/[^a-zA-Z0-9_-]/g, '');
    const gradientId = `breadboard-plastic-${modelId}`;
    const shadowId = `breadboard-shadow-${modelId}`;
    const rowLabels = Array.from({ length: layout.rowCount }, (_, index) => index + 1);
    const boardBottom = layout.height - 6;
    const midpointX = FIRST_ROW_X + (Math.ceil(layout.rowCount / 2) - 0.5) * ROW_SPACING;

    useEffect(() => {
        if (!preview) onMetrics({ width: layout.width, height: layout.height, pins: layout.pins });
    }, [layout, onMetrics, preview]);

    const outerStyle: CSSProperties = preview
        ? { display: 'block', width: layout.width, height: layout.height, transform: `scale(${Math.min(0.2, 72 / layout.width, 58 / layout.height)})`, transformOrigin: 'center center', pointerEvents: 'none' }
        : { display: 'block', position: 'absolute', left: 0, top: 0, width: layout.width, height: layout.height, pointerEvents: 'none' };

    return (
        <svg
            className="breadboard-native-model"
            style={outerStyle}
            width={layout.width}
            height={layout.height}
            viewBox={`0 0 ${layout.width} ${layout.height}`}
            xmlns="http://www.w3.org/2000/svg"
            role="img"
            aria-label={componentId === 'breadboard-full' ? 'Full-size 2D solderless breadboard' : 'Half-size 2D solderless breadboard'}
        >
            <defs>
                <linearGradient id={gradientId} x1="0" y1="0" x2="0.8" y2="1">
                    <stop offset="0" stopColor="#ffffff" />
                    <stop offset="1" stopColor="#e8edf2" />
                </linearGradient>
                <filter id={shadowId} x="-8%" y="-10%" width="116%" height="125%">
                    <feDropShadow dx="0" dy="3" stdDeviation="3" floodColor="#26374b" floodOpacity="0.16" />
                </filter>
            </defs>
            <rect x="4" y="4" width={layout.width - 8} height={boardBottom - 4} rx="12" fill={`url(#${gradientId})`} stroke="#bdc7d2" strokeWidth="1.3" filter={`url(#${shadowId})`} />
            <rect x="17" y="15" width={layout.width - 34} height="48" rx="5" fill="#f5f7f9" stroke="#e0e6ec" />
            <rect x="17" y="70" width={layout.width - 34} height="62" rx="5" fill="#fafbfc" stroke="#e0e6ec" />
            <rect x="17" y="144" width={layout.width - 34} height="62" rx="5" fill="#fafbfc" stroke="#e0e6ec" />
            <rect x="17" y="213" width={layout.width - 34} height="50" rx="5" fill="#f5f7f9" stroke="#e0e6ec" />
            <rect x="17" y="135" width={layout.width - 34} height="6" rx="2" fill="#dce3ea" />
            <path d={`M ${midpointX} 68 V 208`} stroke="#c6ced8" strokeWidth="1" strokeDasharray="3 4" />

            {RAILS.map((rail) => {
                const split = FIRST_ROW_X + (Math.ceil(layout.rowCount / 2) - 0.5) * ROW_SPACING;
                const leftEnd = split - ROW_SPACING * 0.7;
                const rightStart = split + ROW_SPACING * 0.7;
                return (
                    <g key={rail.name}>
                        <path d={`M 28 ${rail.y} H ${leftEnd}`} stroke={rail.color} strokeWidth="1.5" opacity="0.62" />
                        <path d={`M ${rightStart} ${rail.y} H ${layout.width - 28}`} stroke={rail.color} strokeWidth="1.5" opacity="0.62" />
                        <text x="22" y={rail.y + 3} textAnchor="middle" fontSize="10" fontWeight="800" fill={rail.color}>{rail.polarity}</text>
                    </g>
                );
            })}

            {rowLabels.map((row) => {
                const x = FIRST_ROW_X + (row - 1) * ROW_SPACING;
                return (
                    <g key={`row-${row}`}>
                        <text x={x} y="66" textAnchor="middle" fontSize={layout.rowCount > 40 ? '5.5' : '7'} fill="#647386">{row}</text>
                        <text x={x} y="210" textAnchor="middle" fontSize={layout.rowCount > 40 ? '5.5' : '7'} fill="#647386">{row}</text>
                        {Object.entries(TERMINAL_Y).map(([column, y]) => (
                            <g key={`${column}${row}`}>
                                <circle cx={x} cy={y} r="3.5" fill="#303943" stroke="#d0d7df" strokeWidth="1" />
                                <circle cx={x - 0.8} cy={y - 0.8} r="0.75" fill="#8b98a6" opacity="0.8" />
                            </g>
                        ))}
                        {RAILS.map((rail) => (
                            <circle key={`${rail.name}-${row}`} cx={x} cy={rail.y} r="2.8" fill="#343d47" stroke="#cdd5de" strokeWidth="0.8" />
                        ))}
                    </g>
                );
            })}
            {Object.entries(TERMINAL_Y).map(([column, y]) => (
                <text key={column} x="35" y={y + 3} textAnchor="middle" fontSize="8" fontWeight="700" fill="#68788b">{column}</text>
            ))}
            <text x={layout.width / 2} y={layout.height - 9} textAnchor="middle" fontSize="8.5" fill="#64748b">Solderless breadboard · 2.54 mm pitch</text>
        </svg>
    );
}
