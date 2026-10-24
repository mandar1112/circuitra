import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    MousePointer2, Plus, Minus, RotateCw, Trash2, Cable, Hand,
    Download, ChevronDown, ChevronUp, AlertTriangle, Maximize2, Palette
} from 'lucide-react';

import type { ComponentPin } from '../../types/component';
import type { CircuitWire, CircuitWireEndpoint, PlacedComponent } from '../../types/workspace';
import { componentLibrary } from '../../data/componentLibrary';
import BreadboardModel from './BreadboardModel';
import WokwiModel, { getApproximateModelSize, getCircuitPinId, getWokwiModelSpec, hasComponentModel } from './WokwiModel';
import Custom2DModel, { isCustom2DModel, getCustomModelSpec } from './Custom2DModels';
import type { WokwiModelMetrics } from './WokwiModel';
import { analyzeCircuitConnectivity, circuitEndpointKey } from './circuitConnectivity';

import './CircuitCanvas.css';

interface CircuitCanvasProps {
    placedComponents: PlacedComponent[];
    wires?: CircuitWire[];
    selectedComponentId: string | null;
    onSelectComponent: (instanceId: string | null) => void;
    onMoveComponent: (instanceId: string, x: number, y: number) => void;
    onDeleteComponent: (instanceId: string) => void;
    onRotateComponent: (instanceId: string) => void;
    onDoubleClickComponent: (instanceId: string) => void;
    onAddWire: (from: CircuitWireEndpoint, to: CircuitWireEndpoint, color?: string) => void;
    onDeleteWire: (wireId: string) => void;
    onUpdateWireColor?: (wireId: string, color: string) => void;
    onDropComponent: (componentId: string, x: number, y: number) => void;
    onConnectedEndpointsChange?: (endpointKeys: string[]) => void;
}

interface CanvasPin {
    id: string;
    number: string;
    name: string;
    x: number;
    y: number;
    electricalType?: string;
    netGroup?: string;
}

interface ModelPinLayout { pin: CanvasPin; x: number; y: number }
interface PinPoint { x: number; y: number }
type ToolMode = 'select' | 'wire' | 'interact';
type MetricsRecord = Record<string, WokwiModelMetrics>;

const WORLD_WIDTH = 5000;
const WORLD_HEIGHT = 3500;
const FALLBACK_WIDTH = 160;
const FALLBACK_HEIGHT = 80;

function convertLegacyPins(pins: ComponentPin[] | undefined): CanvasPin[] {
    return (pins ?? []).map((pin, index) => ({
        id: pin.id || pin.number || `pin-${index + 1}`,
        number: pin.number || String(index + 1),
        name: pin.name || `Pin ${index + 1}`,
        x: pin.anchor?.x ?? 0,
        y: pin.anchor?.y ?? 0,
        electricalType: pin.electricalType,
    }));
}

function modelSize(componentId: string, metrics: WokwiModelMetrics | undefined) {
    const custom = getCustomModelSpec(componentId);
    if (custom) {
        return {
            width: metrics?.width ?? custom.width,
            height: metrics?.height ?? custom.height,
            scale: 1,
            baseWidth: custom.width,
            baseHeight: custom.height,
        };
    }
    const spec = getWokwiModelSpec(componentId);
    const approximate = getApproximateModelSize(componentId);
    const baseWidth = metrics?.width ?? spec?.width ?? approximate.width ?? FALLBACK_WIDTH;
    const baseHeight = metrics?.height ?? spec?.height ?? approximate.height ?? FALLBACK_HEIGHT;
    const scale = spec?.scale ?? 1;
    return {
        width: Math.max(24, baseWidth * scale),
        height: Math.max(24, baseHeight * scale),
        scale,
        baseWidth,
        baseHeight,
    };
}

function makeNativePinLayout(
    component: PlacedComponent,
    metrics: WokwiModelMetrics,
    definitions: CanvasPin[],
    scale: number,
): ModelPinLayout[] {
    const used = new Set<string>();
    const definitionIds = definitions.map((pin) => pin.id);
    return metrics.pins.map((nativePin) => {
        const id = getCircuitPinId(component.componentId, nativePin.name, definitionIds, used);
        const definition = definitions.find((pin) => pin.id === id)
            ?? definitions.find((pin) => pin.name.toLowerCase() === nativePin.name.toLowerCase());
        const pin: CanvasPin = {
            id,
            number: String(nativePin.number ?? nativePin.name),
            name: nativePin.description || definition?.name || nativePin.name,
            x: nativePin.x,
            y: nativePin.y,
            electricalType: definition?.electricalType,
            netGroup: nativePin.netGroup,
        };
        return { pin, x: nativePin.x * scale, y: nativePin.y * scale };
    });
}

function getPinWorldPoint(component: PlacedComponent, layout: ModelPinLayout, dimensions: { width: number; height: number }): PinPoint {
    const radians = (component.rotation * Math.PI) / 180;
    const dx = layout.x - dimensions.width / 2;
    const dy = layout.y - dimensions.height / 2;
    return {
        x: component.x + dimensions.width / 2 + dx * Math.cos(radians) - dy * Math.sin(radians),
        y: component.y + dimensions.height / 2 + dx * Math.sin(radians) + dy * Math.cos(radians),
    };
}

/** Computes realistic curved jumper wire path with natural arching droop. */
function calculateWireCurve(start: PinPoint, end: PinPoint): string {
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const dist = Math.hypot(dx, dy);

    if (dist < 8) {
        return `M ${start.x} ${start.y} L ${end.x} ${end.y}`;
    }

    const arch = Math.min(85, Math.max(18, dist * 0.22));
    if (Math.abs(dx) >= Math.abs(dy)) {
        // Curve predominantly vertical arch
        const midX = (start.x + end.x) / 2;
        const midY = Math.min(start.y, end.y) - arch;
        return `M ${start.x} ${start.y} Q ${midX} ${midY} ${end.x} ${end.y}`;
    } else {
        // Curve predominantly horizontal arch
        const side = dx >= 0 ? 1 : -1;
        const midX = (start.x + end.x) / 2 + side * arch;
        const midY = (start.y + end.y) / 2;
        return `M ${start.x} ${start.y} Q ${midX} ${midY} ${end.x} ${end.y}`;
    }
}

interface CanvasComponentModelProps {
    component: PlacedComponent;
    selected: boolean;
    layout: ModelPinLayout[];
    dimensions: { width: number; height: number; scale: number; baseWidth: number; baseHeight: number };
    wireMode: boolean;
    interactMode: boolean;
    pendingWirePin: CircuitWireEndpoint | null;
    hoveredTargetPin: CircuitWireEndpoint | null;
    connectedPinKeys: Set<string>;
    onModelMetrics: (instanceId: string, metrics: WokwiModelMetrics) => void;
    onSelect: (instanceId: string | null) => void;
    onMoveStart: (event: React.MouseEvent<HTMLDivElement>, component: PlacedComponent) => void;
    onDelete: (instanceId: string) => void;
    onRotate: (instanceId: string) => void;
    onDoubleClick: (instanceId: string) => void;
    onPinClick: (endpoint: CircuitWireEndpoint) => void;
    onPinHover: (endpoint: CircuitWireEndpoint | null) => void;
}

function CanvasComponentModel({
    component, selected, layout, dimensions,
    wireMode, interactMode, pendingWirePin, hoveredTargetPin, connectedPinKeys,
    onModelMetrics, onSelect, onMoveStart, onDelete, onRotate, onDoubleClick, onPinClick, onPinHover,
}: CanvasComponentModelProps) {
    const legacyDefinition = componentLibrary.find((item) => item.id === component.componentId);
    const modelMetricsCallback = useCallback((metrics: WokwiModelMetrics) => onModelMetrics(component.instanceId, metrics), [component.instanceId, onModelMetrics]);
    const spec = getWokwiModelSpec(component.componentId);
    const isBreadboard = component.componentId === 'breadboard-half' || component.componentId === 'breadboard-full';
    const isCustom = isCustom2DModel(component.componentId);
    const hasVisual = Boolean(spec) || isBreadboard || isCustom;
    const isUnavailableLegacyPart = !hasVisual;
    const name = legacyDefinition?.name ?? component.componentId.split(':').pop() ?? 'Hardware component';
    const category = legacyDefinition?.category ?? 'Circuit part';
    const reference = component.reference ?? component.properties.Reference ?? '';
    const label = reference ? `${reference} · ${name}` : name;

    return (
        <div className="canvas-component-instance" style={{ left: component.x, top: component.y, width: dimensions.width, height: dimensions.height + 28 }}>
            <div
                className={`canvas-component-model ${selected ? 'selected' : ''} ${wireMode ? 'wire-target' : ''} ${interactMode ? 'interact-target' : ''} ${hasVisual ? 'has-model' : 'fallback-model'} ${layout.length > 100 ? 'dense-pins' : ''}`}
                style={{ width: dimensions.width, height: dimensions.height, transform: `rotate(${component.rotation}deg)` }}
                onMouseDown={(event) => onMoveStart(event, component)}
                onClick={(event) => { if (interactMode) { event.stopPropagation(); return; } event.stopPropagation(); onSelect(component.instanceId); }}
                onDoubleClick={(event) => { if (interactMode) return; event.stopPropagation(); onDoubleClick(component.instanceId); }}
                title={`${name} · click pins to wire, drag to place, double-click for properties`}
            >
                {spec ? (
                    <WokwiModel
                        componentId={component.componentId}
                        properties={component.properties}
                        onMetrics={modelMetricsCallback}
                    />
                ) : isBreadboard ? (
                    <BreadboardModel componentId={component.componentId} onMetrics={modelMetricsCallback} />
                ) : isCustom ? (
                    <Custom2DModel
                        componentId={component.componentId}
                        properties={component.properties}
                        onMetrics={modelMetricsCallback}
                        interactive={interactMode}
                    />
                ) : (
                    <div className="wokwi-unavailable-model" role="img" aria-label="Unsupported saved part">
                        <strong>Unsupported part</strong>
                        <span>Remove and place a supported component</span>
                    </div>
                )}

                {layout.map((pinLayout) => {
                    const endpoint = { componentInstanceId: component.instanceId, pinId: pinLayout.pin.id };
                    const isPending = pendingWirePin?.componentInstanceId === endpoint.componentInstanceId && pendingWirePin.pinId === endpoint.pinId;
                    const isHoveredTarget = hoveredTargetPin?.componentInstanceId === endpoint.componentInstanceId && hoveredTargetPin.pinId === endpoint.pinId;
                    const isConnected = connectedPinKeys.has(circuitEndpointKey(endpoint));

                    return (
                        <button
                            type="button"
                            key={pinLayout.pin.id}
                            className={`canvas-pin-model ${wireMode ? 'wire-enabled' : ''} ${isPending ? 'pending' : ''} ${isConnected ? 'connected' : ''} ${isHoveredTarget ? 'snap-target' : ''}`}
                            style={{ left: pinLayout.x, top: pinLayout.y }}
                            title={`${reference || name} · ${pinLayout.pin.name}${pinLayout.pin.electricalType ? ` (${pinLayout.pin.electricalType})` : ''}`}
                            aria-label={`${name} ${pinLayout.pin.name}`}
                            data-pin-number={pinLayout.pin.number}
                            onMouseDown={(event) => event.stopPropagation()}
                            onMouseEnter={() => {
                                if (pendingWirePin && (pendingWirePin.componentInstanceId !== endpoint.componentInstanceId || pendingWirePin.pinId !== endpoint.pinId)) {
                                    onPinHover(endpoint);
                                }
                            }}
                            onMouseLeave={() => {
                                if (hoveredTargetPin?.componentInstanceId === endpoint.componentInstanceId && hoveredTargetPin.pinId === endpoint.pinId) {
                                    onPinHover(null);
                                }
                            }}
                            onClick={(event) => {
                                event.stopPropagation();
                                onPinClick(endpoint);
                            }}
                        >
                            {wireMode && layout.length <= 16 ? pinLayout.pin.number : ''}
                        </button>
                    );
                })}
            </div>

            <div
                className="canvas-component-label"
                style={{ width: Math.max(dimensions.width, 100), left: dimensions.width / 2, top: dimensions.height + 5 }}
                onMouseDown={(event) => onMoveStart(event, component)}
                onClick={(event) => { event.stopPropagation(); onSelect(component.instanceId); }}
                onDoubleClick={(event) => { event.stopPropagation(); onDoubleClick(component.instanceId); }}
            >
                <strong>{label}</strong>
                {!hasVisual && <span>{isUnavailableLegacyPart ? 'Not in library' : category}</span>}
            </div>

            {selected && (
                <div className="canvas-component-actions" onMouseDown={(event) => event.stopPropagation()}>
                    <button type="button" onClick={(event) => { event.stopPropagation(); onRotate(component.instanceId); }} title="Rotate component (R)" aria-label="Rotate component">
                        <RotateCw size={14} />
                    </button>
                    <button type="button" onClick={(event) => { event.stopPropagation(); onDelete(component.instanceId); }} title="Delete component" aria-label="Delete component">
                        <Trash2 size={14} />
                    </button>
                </div>
            )}
        </div>
    );
}

function CircuitCanvas({
    placedComponents, wires = [], selectedComponentId, onSelectComponent, onMoveComponent, onDeleteComponent,
    onRotateComponent, onDoubleClickComponent, onAddWire, onDeleteWire, onUpdateWireColor, onDropComponent, onConnectedEndpointsChange,
}: CircuitCanvasProps) {
    const [draggingComponent, setDraggingComponent] = useState<string | null>(null);
    const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
    const [zoom, setZoom] = useState(100);
    const [toolMode, setToolMode] = useState<ToolMode>('select');
    const [pendingWirePin, setPendingWirePin] = useState<CircuitWireEndpoint | null>(null);
    const [hoveredTargetPin, setHoveredTargetPin] = useState<CircuitWireEndpoint | null>(null);
    const [mouseWorldPos, setMouseWorldPos] = useState<PinPoint | null>(null);
    const [wireColor, setWireColor] = useState('#ef4444');
    const [pendingSnapIds, setPendingSnapIds] = useState<string[]>([]);
    const knownComponentIdsRef = useRef(new Set(placedComponents.map((item) => item.instanceId)));

    const wireColors = [
        { value: '#ef4444', label: 'Red (Power / VCC)' },
        { value: '#1e293b', label: 'Black (Ground / GND)' },
        { value: '#3b82f6', label: 'Blue (Signals)' },
        { value: '#10b981', label: 'Green (Digital I/O)' },
        { value: '#f59e0b', label: 'Yellow (I²C / Data)' },
        { value: '#f97316', label: 'Orange (Serial / TX)' },
        { value: '#8b5cf6', label: 'Purple (SPI / Select)' },
        { value: '#f8fafc', label: 'White (Analog / Ref)' },
        { value: '#64748b', label: 'Gray (Shield)' },
        { value: '#92400e', label: 'Brown (Sensor)' },
        { value: '#06b6d4', label: 'Cyan (Clock)' },
        { value: '#ec4899', label: 'Pink (Aux)' },
    ];

    const [pan, setPan] = useState({ x: 0, y: 0 });
    const [panning, setPanning] = useState(false);
    const [selectedWireId, setSelectedWireId] = useState<string | null>(null);
    const [showCircuitGraph, setShowCircuitGraph] = useState(false);
    const [modelMetrics, setModelMetrics] = useState<MetricsRecord>({});
    const canvasRef = useRef<HTMLDivElement | null>(null);
    const spacePressedRef = useRef(false);
    const panGestureRef = useRef({ clientX: 0, clientY: 0, panX: 0, panY: 0 });

    const handleModelMetrics = useCallback((instanceId: string, metrics: WokwiModelMetrics) => {
        setModelMetrics((current) => {
            const previous = current[instanceId];
            const signature = (value: WokwiModelMetrics | undefined) =>
                value ? JSON.stringify([value.width, value.height, value.pins.map((pin) => [pin.name, pin.x, pin.y, pin.description, pin.netGroup])]) : '';
            if (signature(previous) === signature(metrics)) return current;
            return { ...current, [instanceId]: metrics };
        });
    }, []);

    const layoutsByInstance = useMemo(() => {
        const record: Record<string, ModelPinLayout[]> = {};
        placedComponents.forEach((component) => {
            const legacy = componentLibrary.find((item) => item.id === component.componentId);
            const definitions = convertLegacyPins(legacy?.pins);
            const spec = getWokwiModelSpec(component.componentId);
            const isBoard = component.componentId === 'breadboard-half' || component.componentId === 'breadboard-full';
            const isCustom = isCustom2DModel(component.componentId);
            const nativeMetrics = modelMetrics[component.instanceId];
            if ((spec || isBoard || isCustom) && nativeMetrics?.pins.length) {
                record[component.instanceId] = makeNativePinLayout(component, nativeMetrics, definitions, spec?.scale ?? 1);
            } else {
                record[component.instanceId] = [];
            }
        });
        return record;
    }, [placedComponents, modelMetrics]);

    const getWorldPin = useCallback((endpoint: CircuitWireEndpoint): PinPoint | null => {
        const component = placedComponents.find((item) => item.instanceId === endpoint.componentInstanceId);
        const layout = layoutsByInstance[endpoint.componentInstanceId]?.find((item) => item.pin.id === endpoint.pinId);
        if (!component || !layout) return null;
        const size = modelSize(component.componentId, modelMetrics[component.instanceId]);
        return getPinWorldPoint(component, layout, { width: size.width, height: size.height });
    }, [placedComponents, layoutsByInstance, modelMetrics]);

    const connectivity = useMemo(() => {
        const physicalPins = placedComponents.flatMap((component) => {
            const size = modelSize(component.componentId, modelMetrics[component.instanceId]);
            return (layoutsByInstance[component.instanceId] ?? []).map((layout) => {
                const point = getPinWorldPoint(component, layout, { width: size.width, height: size.height });
                return {
                    endpoint: { componentInstanceId: component.instanceId, pinId: layout.pin.id },
                    componentId: component.componentId,
                    number: layout.pin.number,
                    name: layout.pin.name,
                    x: point.x,
                    y: point.y,
                    netGroup: layout.pin.netGroup,
                };
            });
        });
        return analyzeCircuitConnectivity(placedComponents, wires, physicalPins);
    }, [placedComponents, wires, layoutsByInstance, modelMetrics]);

    const connectedPinKeys = useMemo(() => new Set(Object.keys(connectivity.endpointToNet)), [connectivity]);

    useEffect(() => {
        onConnectedEndpointsChange?.(Object.keys(connectivity.endpointToNet));
    }, [connectivity, onConnectedEndpointsChange]);

    // Smooth mouse scroll zoom centered around cursor position
    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;

        const handleWheel = (event: WheelEvent) => {
            event.preventDefault();
            const rect = canvas.getBoundingClientRect();
            const clientX = event.clientX;
            const clientY = event.clientY;

            const currentScale = zoom / 100;
            const worldX = (clientX - rect.left - pan.x) / currentScale;
            const worldY = (clientY - rect.top - pan.y) / currentScale;

            const zoomDelta = event.deltaY < 0 ? 1.12 : 0.89;
            const newZoom = Math.min(260, Math.max(30, Math.round(zoom * zoomDelta)));

            if (newZoom === zoom) return;

            const newScale = newZoom / 100;
            const newPanX = clientX - rect.left - worldX * newScale;
            const newPanY = clientY - rect.top - worldY * newScale;

            setZoom(newZoom);
            setPan({ x: newPanX, y: newPanY });
        };

        canvas.addEventListener('wheel', handleWheel, { passive: false });
        return () => canvas.removeEventListener('wheel', handleWheel);
    }, [zoom, pan]);

    // Track mouse world position for real-time wire preview
    const handleCanvasMouseMove = (event: React.MouseEvent<HTMLDivElement>) => {
        if (!pendingWirePin || !canvasRef.current) return;
        const rect = canvasRef.current.getBoundingClientRect();
        const scale = zoom / 100;
        const curWorldX = (event.clientX - rect.left - pan.x) / scale;
        const curWorldY = (event.clientY - rect.top - pan.y) / scale;
        setMouseWorldPos({ x: curWorldX, y: curWorldY });
    };

    const handleSelectWireColor = (color: string) => {
        setWireColor(color);
        if (selectedWireId && onUpdateWireColor) {
            onUpdateWireColor(selectedWireId, color);
        }
    };

    const handleFitToView = () => {
        if (!placedComponents.length) {
            setZoom(100);
            setPan({ x: 0, y: 0 });
            return;
        }
        const canvas = canvasRef.current;
        if (!canvas) return;
        const rect = canvas.getBoundingClientRect();
        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        placedComponents.forEach((c) => {
            const size = modelSize(c.componentId, modelMetrics[c.instanceId]);
            minX = Math.min(minX, c.x);
            minY = Math.min(minY, c.y);
            maxX = Math.max(maxX, c.x + size.width);
            maxY = Math.max(maxY, c.y + size.height);
        });
        const padding = 70;
        const contentW = Math.max(100, maxX - minX + padding * 2);
        const contentH = Math.max(100, maxY - minY + padding * 2);
        const fitScale = Math.min(1.6, Math.max(0.4, Math.min(rect.width / contentW, rect.height / contentH)));
        const fitZoom = Math.round(fitScale * 100);
        const centerX = (minX + maxX) / 2;
        const centerY = (minY + maxY) / 2;
        const newPanX = rect.width / 2 - centerX * fitScale;
        const newPanY = rect.height / 2 - centerY * fitScale;
        setZoom(fitZoom);
        setPan({ x: newPanX, y: newPanY });
    };

    const snapPositionToBreadboard = useCallback((componentInstanceId: string, x: number, y: number): PinPoint => {
        const component = placedComponents.find((item) => item.instanceId === componentInstanceId);
        if (!component || component.componentId.startsWith('breadboard-') || component.componentId.startsWith('board-')) return { x, y };
        const board = placedComponents.find((item) => item.componentId.startsWith('breadboard-'));
        if (!board) return { x, y };
        const componentLayout = layoutsByInstance[componentInstanceId] ?? [];
        const holeLayout = layoutsByInstance[board.instanceId] ?? [];
        if (!componentLayout.length || !holeLayout.length) return { x, y };

        const candidateHoles = holeLayout.filter((item) => /^[A-J]\d+$/.test(item.pin.number) || /^[+−]\d+$/.test(item.pin.number));
        if (!candidateHoles.length) return { x, y };
        const dimensions = modelSize(component.componentId, modelMetrics[component.instanceId]);
        const boardDimensions = modelSize(board.componentId, modelMetrics[board.instanceId]);
        const movedComponent = { ...component, x, y };
        let nearest: { distance: number; deltaX: number; deltaY: number } | null = null;
        for (const componentPin of componentLayout) {
            const componentPoint = getPinWorldPoint(movedComponent, componentPin, dimensions);
            for (const hole of candidateHoles) {
                const holePoint = getPinWorldPoint(board, hole, boardDimensions);
                const deltaX = holePoint.x - componentPoint.x;
                const deltaY = holePoint.y - componentPoint.y;
                const distance = Math.hypot(deltaX, deltaY);
                if (!nearest || distance < nearest.distance) nearest = { distance, deltaX, deltaY };
            }
        }
        if (nearest && nearest.distance <= 18) return { x: x + nearest.deltaX, y: y + nearest.deltaY };
        return { x, y };
    }, [placedComponents, layoutsByInstance, modelMetrics]);

    const snapPositionRef = useRef(snapPositionToBreadboard);
    const moveComponentRef = useRef(onMoveComponent);
    useEffect(() => {
        snapPositionRef.current = snapPositionToBreadboard;
        moveComponentRef.current = onMoveComponent;
    }, [snapPositionToBreadboard, onMoveComponent]);

    useEffect(() => {
        const newlyAdded = placedComponents.filter((item) => !knownComponentIdsRef.current.has(item.instanceId));
        if (!newlyAdded.length) return;
        newlyAdded.forEach((item) => knownComponentIdsRef.current.add(item.instanceId));
        const eligible = newlyAdded.filter((item) => !item.componentId.startsWith('breadboard-') && !item.componentId.startsWith('board-'));
        if (eligible.length) setPendingSnapIds((current) => Array.from(new Set([...current, ...eligible.map((item) => item.instanceId)])));
    }, [placedComponents]);

    useEffect(() => {
        if (!pendingSnapIds.length) return;
        const stillPending: string[] = [];
        for (const instanceId of pendingSnapIds) {
            const component = placedComponents.find((item) => item.instanceId === instanceId);
            if (!component) continue;
            if (hasComponentModel(component.componentId) && !modelMetrics[instanceId]) {
                stillPending.push(instanceId);
                continue;
            }
            const snapped = snapPositionToBreadboard(instanceId, component.x, component.y);
            if (Math.abs(snapped.x - component.x) > 0.2 || Math.abs(snapped.y - component.y) > 0.2) {
                onMoveComponent(instanceId, snapped.x, snapped.y);
            }
        }
        setPendingSnapIds((current) => {
            if (current.length === stillPending.length && current.every((id, index) => id === stillPending[index])) return current;
            return stillPending;
        });
    }, [pendingSnapIds, placedComponents, modelMetrics, snapPositionToBreadboard, onMoveComponent]);

    const handleComponentMouseDown = (event: React.MouseEvent<HTMLDivElement>, component: PlacedComponent) => {
        if (event.button !== 0) return;
        // Interact mode belongs to the embedded Wokwi control (button, switch,
        // potentiometer, etc.), never to the canvas drag handler. Stop bubbling so
        // the click cannot accidentally begin a pan/selection gesture.
        if (toolMode === 'interact') {
            event.stopPropagation();
            return;
        }
        if (toolMode === 'wire' || spacePressedRef.current) return;
        event.stopPropagation();
        const canvas = canvasRef.current;
        if (!canvas) return;
        const rect = canvas.getBoundingClientRect();
        const scale = zoom / 100;
        setDraggingComponent(component.instanceId);
        setDragOffset({
            x: (event.clientX - rect.left - pan.x) / scale - component.x,
            y: (event.clientY - rect.top - pan.y) / scale - component.y,
        });
        onSelectComponent(component.instanceId);
        setSelectedWireId(null);
    };

    useEffect(() => {
        if (!draggingComponent) return;
        const handleMouseMove = (event: MouseEvent) => {
            const canvas = canvasRef.current;
            if (!canvas) return;
            const rect = canvas.getBoundingClientRect();
            const scale = zoom / 100;
            const x = (event.clientX - rect.left - pan.x) / scale - dragOffset.x;
            const y = (event.clientY - rect.top - pan.y) / scale - dragOffset.y;
            const constrainedX = Math.max(10, x);
            const constrainedY = Math.max(50, y);
            const snapped = snapPositionRef.current(draggingComponent, constrainedX, constrainedY);
            moveComponentRef.current(draggingComponent, snapped.x, snapped.y);
        };
        const handleMouseUp = () => setDraggingComponent(null);
        document.addEventListener('mousemove', handleMouseMove);
        document.addEventListener('mouseup', handleMouseUp);
        return () => {
            document.removeEventListener('mousemove', handleMouseMove);
            document.removeEventListener('mouseup', handleMouseUp);
        };
    }, [draggingComponent, dragOffset, zoom, pan]);

    useEffect(() => {
        if (!panning) return;
        const handleMouseMove = (event: MouseEvent) => setPan({
            x: panGestureRef.current.panX + event.clientX - panGestureRef.current.clientX,
            y: panGestureRef.current.panY + event.clientY - panGestureRef.current.clientY,
        });
        const handleMouseUp = () => setPanning(false);
        document.addEventListener('mousemove', handleMouseMove);
        document.addEventListener('mouseup', handleMouseUp);
        return () => {
            document.removeEventListener('mousemove', handleMouseMove);
            document.removeEventListener('mouseup', handleMouseUp);
        };
    }, [panning]);

    const handleCanvasMouseDown = (event: React.MouseEvent<HTMLDivElement>) => {
        if (event.button === 1 || (event.button === 0 && spacePressedRef.current)) {
            event.preventDefault();
            panGestureRef.current = { clientX: event.clientX, clientY: event.clientY, panX: pan.x, panY: pan.y };
            setPanning(true);
            setSelectedWireId(null);
        }
    };

    const handleDragOver = (event: React.DragEvent<HTMLDivElement>) => {
        if (event.dataTransfer.types.includes('application/x-circuitra-component')) {
            event.preventDefault();
            event.dataTransfer.dropEffect = 'copy';
        }
    };

    const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
        event.preventDefault();
        const componentId = event.dataTransfer.getData('application/x-circuitra-component');
        if (!componentId || !canvasRef.current) return;
        const rect = canvasRef.current.getBoundingClientRect();
        const scale = zoom / 100;
        const size = getApproximateModelSize(componentId);
        const x = (event.clientX - rect.left - pan.x) / scale - size.width / 2;
        const y = (event.clientY - rect.top - pan.y) / scale - size.height / 2;
        onDropComponent(componentId, Math.max(10, x), Math.max(50, y));
    };

    const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
        if (event.code === 'Space' && !(event.target instanceof HTMLInputElement) && !(event.target instanceof HTMLTextAreaElement)) {
            event.preventDefault();
            spacePressedRef.current = true;
            return;
        }
        if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
        if (event.key === 'Escape') {
            setPendingWirePin(null);
            setHoveredTargetPin(null);
            setMouseWorldPos(null);
            setSelectedWireId(null);
            return;
        }
        if (event.key === 'Delete' || event.key === 'Backspace') {
            if (selectedWireId) {
                event.preventDefault();
                onDeleteWire(selectedWireId);
                setSelectedWireId(null);
            } else if (selectedComponentId) {
                event.preventDefault();
                onDeleteComponent(selectedComponentId);
            }
        } else if (event.key.toLowerCase() === 'r' && selectedComponentId) {
            event.preventDefault();
            onRotateComponent(selectedComponentId);
        }
    };

    const handleKeyUp = (event: React.KeyboardEvent<HTMLDivElement>) => {
        if (event.code === 'Space') spacePressedRef.current = false;
    };

    const handlePinClick = (endpoint: CircuitWireEndpoint) => {
        if (!pendingWirePin) {
            // Start a wire from this pin immediately (in any mode)
            setPendingWirePin(endpoint);
            setToolMode('wire');
            const pinPoint = getWorldPin(endpoint);
            if (pinPoint) setMouseWorldPos(pinPoint);
            return;
        }

        // Clicked the same pin: cancel wiring
        if (pendingWirePin.componentInstanceId === endpoint.componentInstanceId && pendingWirePin.pinId === endpoint.pinId) {
            setPendingWirePin(null);
            setHoveredTargetPin(null);
            setMouseWorldPos(null);
            return;
        }

        // Avoid duplicate wires
        const exists = wires.some((wire) => (
            (wire.from.componentInstanceId === pendingWirePin.componentInstanceId && wire.from.pinId === pendingWirePin.pinId && wire.to.componentInstanceId === endpoint.componentInstanceId && wire.to.pinId === endpoint.pinId)
            || (wire.to.componentInstanceId === pendingWirePin.componentInstanceId && wire.to.pinId === pendingWirePin.pinId && wire.from.componentInstanceId === endpoint.componentInstanceId && wire.from.pinId === endpoint.pinId)
        ));

        if (!exists) {
            onAddWire(pendingWirePin, endpoint, wireColor);
        }

        setPendingWirePin(null);
        setHoveredTargetPin(null);
        setMouseWorldPos(null);
    };

    const exportNetlist = useCallback(() => {
        const document = {
            format: 'circuitra-netlist',
            schemaVersion: 1,
            generatedAt: new Date().toISOString(),
            scope: 'Circuit connectivity only; simulation is not run by this export.',
            components: placedComponents.map((component) => ({
                instanceId: component.instanceId,
                reference: component.reference ?? component.properties.Reference ?? component.instanceId,
                componentId: component.componentId,
                position: { x: component.x, y: component.y },
                rotation: component.rotation,
                properties: component.properties,
            })),
            jumpers: wires,
            nets: connectivity.allNets.map((net) => ({
                id: net.id,
                connected: net.connected,
                connectedByWire: net.connectedByWire,
                connectedByBreadboard: net.connectedByBreadboard,
                members: net.members.map((member) => ({
                    reference: member.reference,
                    componentId: member.componentId,
                    instanceId: member.componentInstanceId,
                    pinId: member.pinId,
                    pinNumber: member.pinNumber,
                    pinName: member.pinName,
                    breadboardHole: member.isBreadboardHole,
                })),
            })),
            checks: {
                totalNetCount: connectivity.allNets.length,
                connectedNetCount: connectivity.connectedNetCount,
                breadboardContactCount: connectivity.breadboardContactCount,
                unconnectedComponentPinCount: connectivity.unconnectedComponentPinCount,
                danglingWireCount: connectivity.danglingWireCount,
            },
        };
        const blob = new Blob([JSON.stringify(document, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = window.document.createElement('a');
        link.href = url;
        link.download = 'circuitra-netlist.json';
        link.click();
        window.requestAnimationFrame(() => URL.revokeObjectURL(url));
    }, [placedComponents, wires, connectivity]);

    return (
        <div
            ref={canvasRef}
            className={`circuit-canvas ${toolMode === 'wire' ? 'wire-mode-active' : ''} ${pendingWirePin ? 'drawing-wire' : ''} ${panning ? 'is-panning' : ''}`}
            tabIndex={0}
            onMouseDown={handleCanvasMouseDown}
            onMouseMove={handleCanvasMouseMove}
            onClick={() => {
                if (toolMode === 'select' && !pendingWirePin) {
                    onSelectComponent(null);
                    setSelectedWireId(null);
                }
            }}
            onKeyDown={handleKeyDown}
            onKeyUp={handleKeyUp}
            onBlur={() => { spacePressedRef.current = false; }}
            onDragOver={handleDragOver}
            onDrop={handleDrop}
        >
            <div className="canvas-grid" />

            {/* Canvas Top Toolbar */}
            <div className="canvas-toolbar" onClick={(event) => event.stopPropagation()}>
                <div className="canvas-tool-group">
                    <button
                        type="button"
                        className={toolMode === 'select' && !pendingWirePin ? 'active' : ''}
                        onClick={() => {
                            setToolMode('select');
                            setPendingWirePin(null);
                            setHoveredTargetPin(null);
                            setMouseWorldPos(null);
                        }}
                        title="Select and move components (Click any pin directly to wire)"
                    >
                        <MousePointer2 size={15} />
                        <span>Select</span>
                    </button>
                    <button
                        type="button"
                        className={toolMode === 'wire' || pendingWirePin ? 'active wire-tool' : ''}
                        onClick={() => {
                            setToolMode(toolMode === 'wire' ? 'select' : 'wire');
                            setPendingWirePin(null);
                            setHoveredTargetPin(null);
                            setMouseWorldPos(null);
                        }}
                        title="Wire Mode: click any two pins or breadboard holes to connect"
                    >
                        <Cable size={15} />
                        <span>Wire</span>
                    </button>
                    <button
                        type="button"
                        className={toolMode === 'interact' ? 'active' : ''}
                        onClick={() => {
                            setToolMode(toolMode === 'interact' ? 'select' : 'interact');
                            setPendingWirePin(null);
                            setHoveredTargetPin(null);
                            setMouseWorldPos(null);
                        }}
                        title="Interact Mode: push buttons, toggle switches, spin motors"
                    >
                        <Hand size={15} />
                        <span>Interact</span>
                    </button>
                </div>

                {/* Wire Color Palette */}
                <div className="canvas-wire-palette" role="group" aria-label="Wire color palette">
                    <div className="canvas-wire-colors">
                        {wireColors.map((color) => (
                            <button
                                key={color.value}
                                type="button"
                                className={wireColor === color.value ? 'active' : ''}
                                style={{ '--wire-color': color.value } as React.CSSProperties}
                                onClick={() => handleSelectWireColor(color.value)}
                                title={color.label}
                                aria-label={color.label}
                            />
                        ))}
                    </div>

                    {/* Custom HTML Color Picker */}
                    <div className="custom-color-picker-wrapper" title="Pick any custom wire color">
                        <label htmlFor="custom-wire-color-input" className="custom-color-swatch" style={{ background: wireColor }}>
                            <Palette size={12} color={wireColor === '#f8fafc' ? '#0f172a' : '#fff'} />
                        </label>
                        <input
                            id="custom-wire-color-input"
                            type="color"
                            value={wireColor}
                            onChange={(e) => handleSelectWireColor(e.target.value)}
                            className="hidden-color-input"
                        />
                    </div>
                </div>

                {selectedWireId && (
                    <div className="canvas-selected-wire-banner">
                        <span>Wire selected</span>
                        <button type="button" onClick={() => { onDeleteWire(selectedWireId); setSelectedWireId(null); }} title="Delete selected wire (Del)">
                            <Trash2 size={13} /> Delete
                        </button>
                    </div>
                )}

                <span className="canvas-toolbar-hint">
                    {pendingWirePin
                        ? 'Select target pin or hole · Esc to cancel'
                        : toolMode === 'wire'
                            ? 'Click any component pin or breadboard hole to connect'
                            : toolMode === 'interact'
                                ? 'Directly interact with buttons, switches and motors'
                                : 'Click any pin to start wiring · Scroll wheel to zoom · Space + drag to pan'}
                </span>
            </div>

            {/* Canvas World Area */}
            <div
                className="canvas-world"
                style={{
                    width: `${WORLD_WIDTH}px`,
                    height: `${WORLD_HEIGHT}px`,
                    transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom / 100})`,
                }}
            >
                {/* SVG Connections & Jumper Wires Layer */}
                <svg className="canvas-wire-layer" width={WORLD_WIDTH} height={WORLD_HEIGHT} viewBox={`0 0 ${WORLD_WIDTH} ${WORLD_HEIGHT}`} aria-label="Circuit wires">
                    <defs>
                        <filter id="wire-shadow" x="-10%" y="-10%" width="120%" height="120%">
                            <feDropShadow dx="0" dy="2" stdDeviation="2.5" floodColor="#0f172a" floodOpacity="0.25" />
                        </filter>
                    </defs>

                    {/* Placed Circuit Wires */}
                    {wires.map((wire) => {
                        const start = getWorldPin(wire.from);
                        const end = getWorldPin(wire.to);
                        if (!start || !end) return null;
                        const d = calculateWireCurve(start, end);
                        const isSelected = selectedWireId === wire.id;
                        const color = wire.color || '#ef4444';

                        return (
                            <g key={wire.id} className={`canvas-wire-group ${isSelected ? 'selected' : ''}`}>
                                {/* Shadow and Underlay */}
                                <path d={d} className="canvas-wire-underlay" filter="url(#wire-shadow)" pointerEvents="none" />
                                {isSelected && (
                                    <path d={d} className="canvas-wire-halo" stroke="#f59e0b" strokeWidth="8" strokeLinecap="round" fill="none" opacity="0.6" pointerEvents="none" />
                                )}
                                {/* Main Colored Jumper Wire */}
                                <path
                                    d={d}
                                    className={`canvas-wire-path ${isSelected ? 'selected' : ''}`}
                                    style={{ stroke: isSelected ? '#f59e0b' : color }}
                                    pointerEvents="stroke"
                                    onClick={(event) => {
                                        event.stopPropagation();
                                        setSelectedWireId(wire.id);
                                        onSelectComponent(null);
                                    }}
                                    onContextMenu={(event) => {
                                        event.preventDefault();
                                        event.stopPropagation();
                                        onDeleteWire(wire.id);
                                        setSelectedWireId(null);
                                    }}
                                />
                                {/* Metallic Jumper Pin Contacts */}
                                <circle cx={start.x} cy={start.y} r="3.5" fill={color} stroke="#fff" strokeWidth="1.2" pointerEvents="none" />
                                <circle cx={end.x} cy={end.y} r="3.5" fill={color} stroke="#fff" strokeWidth="1.2" pointerEvents="none" />
                            </g>
                        );
                    })}

                    {/* Active Rubber-banding Live Wire Preview */}
                    {pendingWirePin && (() => {
                        const start = getWorldPin(pendingWirePin);
                        if (!start) return null;
                        const targetPoint = hoveredTargetPin ? getWorldPin(hoveredTargetPin) : mouseWorldPos;
                        if (!targetPoint) return null;
                        const d = calculateWireCurve(start, targetPoint);

                        return (
                            <g className="canvas-pending-wire-group" pointerEvents="none">
                                <path d={d} className="canvas-wire-underlay" strokeWidth="7" opacity="0.5" />
                                <path d={d} className="canvas-wire-path pending-preview" style={{ stroke: wireColor }} strokeDasharray="5 3" />
                                <circle cx={start.x} cy={start.y} r="4.5" fill={wireColor} stroke="#fff" strokeWidth="1.5" />
                                <circle cx={targetPoint.x} cy={targetPoint.y} r="5" fill="#fff" stroke={wireColor} strokeWidth="2.5" />
                            </g>
                        );
                    })()}
                </svg>

                {/* Placed Hardware Components */}
                {placedComponents.map((component) => {
                    const metrics = modelMetrics[component.instanceId];
                    const dimensions = modelSize(component.componentId, metrics);
                    return (
                        <CanvasComponentModel
                            key={component.instanceId}
                            component={component}
                            selected={selectedComponentId === component.instanceId}
                            layout={layoutsByInstance[component.instanceId] ?? []}
                            dimensions={dimensions}
                            wireMode={toolMode === 'wire' || Boolean(pendingWirePin)}
                            interactMode={toolMode === 'interact'}
                            pendingWirePin={pendingWirePin}
                            hoveredTargetPin={hoveredTargetPin}
                            connectedPinKeys={connectedPinKeys}
                            onModelMetrics={handleModelMetrics}
                            onSelect={onSelectComponent}
                            onMoveStart={handleComponentMouseDown}
                            onDelete={onDeleteComponent}
                            onRotate={onRotateComponent}
                            onDoubleClick={onDoubleClickComponent}
                            onPinClick={handlePinClick}
                            onPinHover={setHoveredTargetPin}
                        />
                    );
                })}
            </div>

            {/* Empty State */}
            {placedComponents.length === 0 && (
                <div className="canvas-empty-state">
                    <div className="canvas-empty-icon"><Plus size={24} /></div>
                    <h2>Start Designing Your Circuit</h2>
                    <p>Add components from the library. Click any pin or breadboard hole directly to draw jumper wires, and scroll with the mouse to zoom in and out.</p>
                </div>
            )}

            {/* Pending Wire Status Banner */}
            {pendingWirePin && (
                <div className="canvas-wire-status">
                    <span className="pulsing-dot" />
                    <strong>Source pin selected.</strong> Choose a destination pin or breadboard hole, or press Esc to cancel.
                </div>
            )}

            {/* Connectivity Graph Inspector Bar */}
            <div className="canvas-circuit-report" onMouseDown={(event) => event.stopPropagation()} onClick={(event) => event.stopPropagation()}>
                <div className="canvas-circuit-report-bar">
                    <div className="canvas-circuit-report-stats">
                        <span className="canvas-circuit-report-heading">
                            {connectivity.danglingWireCount > 0 ? <AlertTriangle size={13} /> : <Cable size={13} />}
                            Circuit Connectivity
                        </span>
                        <span>{connectivity.connectedNetCount} net{connectivity.connectedNetCount === 1 ? '' : 's'}</span>
                        <span>{wires.length} jumper{wires.length === 1 ? '' : 's'}</span>
                        <span>{connectivity.breadboardContactCount} breadboard contacts</span>
                        {connectivity.danglingWireCount > 0 && <span className="circuit-report-warning">{connectivity.danglingWireCount} dangling</span>}
                    </div>
                    <div className="canvas-circuit-report-actions">
                        <button type="button" onClick={() => setShowCircuitGraph((value) => !value)} title="Inspect electrical nets derived from wires and breadboard contacts">
                            {showCircuitGraph ? <ChevronDown size={13} /> : <ChevronUp size={13} />}
                            {showCircuitGraph ? 'Hide' : 'Details'}
                        </button>
                        <button type="button" onClick={exportNetlist} title="Export the circuit connections as a JSON netlist">
                            <Download size={13} /> Export
                        </button>
                    </div>
                </div>
                {showCircuitGraph && (
                    <div className="canvas-circuit-report-details">
                        <div className="canvas-circuit-report-details-title">Derived Connection Graph <span>electrical nets</span></div>
                        {connectivity.nets.length === 0 ? (
                            <p className="canvas-circuit-report-empty">No pins are connected across components yet. Connect pins using jumper wires or place components directly into connected breadboard holes.</p>
                        ) : connectivity.nets.map((net) => {
                            const componentPins = net.members.filter((member) => !member.isBreadboardHole);
                            const holePins = net.members.filter((member) => member.isBreadboardHole);
                            const componentLabels = componentPins.map((member) => `${member.reference}.${member.pinNumber || member.pinName}`);
                            const holeLabels = holePins.slice(0, 5).map((member) => member.pinNumber).join(', ');
                            return (
                                <div className="canvas-circuit-net-row" key={net.id}>
                                    <strong>{net.id}</strong>
                                    <div>
                                        <span>{componentLabels.join(' ↔ ') || 'Board contacts'}</span>
                                        {holePins.length > 0 && <small>{holePins.length} connected breadboard holes{holeLabels ? ` · ${holeLabels}${holePins.length > 5 ? ', …' : ''}` : ''}</small>}
                                        <small>{[net.connectedByWire ? 'jumper' : '', net.connectedByBreadboard ? 'breadboard strip' : ''].filter(Boolean).join(' + ')}</small>
                                    </div>
                                </div>
                            );
                        })}
                        <div className="canvas-circuit-report-footer">
                            {connectivity.unconnectedComponentPinCount} component pins have no path to another component.
                            {connectivity.danglingWireCount > 0 ? ` ${connectivity.danglingWireCount} wire(s) refer to missing pin data.` : ''}
                        </div>
                    </div>
                )}
            </div>

            {/* Bottom Right Zoom & View Controls */}
            <div className="canvas-controls" onMouseDown={(event) => event.stopPropagation()} onClick={(event) => event.stopPropagation()}>
                <button type="button" onClick={() => setZoom((value) => Math.max(30, value - 15))} disabled={zoom <= 30} title="Zoom out (Mouse scroll down)">
                    <Minus size={15} />
                </button>
                <button type="button" className="canvas-zoom-level" onClick={() => { setZoom(100); setPan({ x: 0, y: 0 }); }} title="Reset to 100% zoom and position">
                    {zoom}%
                </button>
                <button type="button" onClick={() => setZoom((value) => Math.min(260, value + 15))} disabled={zoom >= 260} title="Zoom in (Mouse scroll up)">
                    <Plus size={15} />
                </button>
                <button type="button" onClick={handleFitToView} title="Fit all components into view">
                    <Maximize2 size={14} />
                </button>
            </div>
        </div>
    );
}

export default CircuitCanvas;
