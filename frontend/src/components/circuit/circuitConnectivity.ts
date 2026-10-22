import type { ComponentDefinition } from '../../types/component';
import type { CircuitWire, CircuitWireEndpoint, PlacedComponent } from '../../types/workspace';
import { componentLibrary } from '../../data/componentLibrary';

/** A physical pin in canvas/world coordinates. Coordinates are derived from the rendered model. */
export interface CircuitPhysicalPin {
    endpoint: CircuitWireEndpoint;
    componentId: string;
    number: string;
    name: string;
    x: number;
    y: number;
    /** Pins carrying the same native group are electrically common inside this model. */
    netGroup?: string;
}

export interface CircuitNetMember {
    componentInstanceId: string;
    componentId: string;
    reference: string;
    pinId: string;
    pinNumber: string;
    pinName: string;
    isBreadboardHole: boolean;
}

export interface CircuitNet {
    id: string;
    members: CircuitNetMember[];
    connected: boolean;
    connectedByWire: boolean;
    connectedByBreadboard: boolean;
}

export interface CircuitConnectivityAnalysis {
    /** Nets that join a pin on one component to a pin or conductive strip on another component. */
    nets: CircuitNet[];
    /** Full graph, including isolated pins, for a complete exported netlist. */
    allNets: CircuitNet[];
    connectedNetCount: number;
    breadboardContactCount: number;
    unconnectedComponentPinCount: number;
    danglingWireCount: number;
    /** Lookup key: `${componentInstanceId}\u0000${pinId}` -> net id. */
    endpointToNet: Record<string, string>;
}

export const circuitEndpointKey = (endpoint: CircuitWireEndpoint): string =>
    `${endpoint.componentInstanceId}\u0000${endpoint.pinId}`;

const isBreadboard = (componentId: string) => componentId.startsWith('breadboard-');
const isBoardHole = (pin: CircuitPhysicalPin) => isBreadboard(pin.componentId) && Boolean(pin.netGroup);
const keyForNetGroup = (pin: CircuitPhysicalPin) => `${pin.endpoint.componentInstanceId}\u0000${pin.netGroup}`;

class UnionFind {
    private readonly parent = new Map<string, string>();
    private readonly rank = new Map<string, number>();

    add(key: string) {
        if (!this.parent.has(key)) {
            this.parent.set(key, key);
            this.rank.set(key, 0);
        }
    }

    find(key: string): string {
        this.add(key);
        const parent = this.parent.get(key)!;
        if (parent !== key) this.parent.set(key, this.find(parent));
        return this.parent.get(key)!;
    }

    union(left: string, right: string) {
        let rootLeft = this.find(left);
        let rootRight = this.find(right);
        if (rootLeft === rootRight) return;
        const rankLeft = this.rank.get(rootLeft) ?? 0;
        const rankRight = this.rank.get(rootRight) ?? 0;
        if (rankLeft < rankRight) [rootLeft, rootRight] = [rootRight, rootLeft];
        this.parent.set(rootRight, rootLeft);
        if (rankLeft === rankRight) this.rank.set(rootLeft, rankLeft + 1);
    }
}

function findDefinition(componentId: string): ComponentDefinition | undefined {
    return componentLibrary.find((component) => component.id === componentId);
}

/**
 * Build the electrical connectivity graph used by the editor only (not the simulator).
 * It combines explicit jumper wires, native internal pin groups, component pin groups,
 * breadboard strips, and physical component-pin contact with a breadboard hole.
 */
export function analyzeCircuitConnectivity(
    placedComponents: PlacedComponent[],
    wires: CircuitWire[],
    physicalPins: CircuitPhysicalPin[],
    contactTolerance = 4.8,
): CircuitConnectivityAnalysis {
    const unionFind = new UnionFind();
    const pinByKey = new Map<string, CircuitPhysicalPin>();
    const componentById = new Map<string, PlacedComponent>();

    for (const component of placedComponents) componentById.set(component.instanceId, component);
    for (const pin of physicalPins) {
        const key = circuitEndpointKey(pin.endpoint);
        pinByKey.set(key, pin);
        unionFind.add(key);
    }

    // A component can expose electrically common physical pins (e.g. duplicated GND pads).
    for (const component of placedComponents) {
        const definition = findDefinition(component.componentId);
        const groups = definition?.internalPinGroups ?? [];
        for (const ids of groups) {
            const keys = ids
                .map((pinId) => circuitEndpointKey({ componentInstanceId: component.instanceId, pinId }))
                .filter((key) => pinByKey.has(key));
            for (let index = 1; index < keys.length; index += 1) unionFind.union(keys[0], keys[index]);
        }
    }

    // Native model metadata describes internal electrical groups; on a breadboard this
    // encodes five-hole terminal strips and the separated power rails.
    const nativeGroups = new Map<string, string[]>();
    for (const pin of physicalPins) {
        if (!pin.netGroup) continue;
        const groupKey = keyForNetGroup(pin);
        const keys = nativeGroups.get(groupKey) ?? [];
        keys.push(circuitEndpointKey(pin.endpoint));
        nativeGroups.set(groupKey, keys);
    }
    for (const keys of nativeGroups.values()) {
        for (let index = 1; index < keys.length; index += 1) unionFind.union(keys[0], keys[index]);
    }

    // Explicit jumper wires are the source of truth for manually wired connections.
    let danglingWireCount = 0;
    for (const wire of wires) {
        const fromKey = circuitEndpointKey(wire.from);
        const toKey = circuitEndpointKey(wire.to);
        if (!pinByKey.has(fromKey) || !pinByKey.has(toKey)) {
            danglingWireCount += 1;
            continue;
        }
        unionFind.union(fromKey, toKey);
    }

    // Physical through-hole contact: a component pin close to a breadboard hole joins
    // that hole's conductive strip, without requiring a decorative wire to be drawn.
    const breadboardHoles = physicalPins.filter(isBoardHole);
    const breadboardContacts = new Set<string>();
    // Spatial buckets keep contact detection fast while the user drags a component.
    // The bucket lookup is screen-coordinate based, so it also works when a breadboard
    // is rotated on the canvas.
    const cellSize = Math.max(8, contactTolerance * 2);
    const cellKey = (x: number, y: number) => `${Math.floor(x / cellSize)}:${Math.floor(y / cellSize)}`;
    const holeGrid = new Map<string, CircuitPhysicalPin[]>();
    for (const hole of breadboardHoles) {
        const key = cellKey(hole.x, hole.y);
        const bucket = holeGrid.get(key) ?? [];
        bucket.push(hole);
        holeGrid.set(key, bucket);
    }
    for (const pin of physicalPins) {
        if (isBreadboard(pin.componentId) || !Number.isFinite(pin.x) || !Number.isFinite(pin.y)) continue;
        let nearest: { hole: CircuitPhysicalPin; distance: number } | null = null;
        const minCellX = Math.floor((pin.x - contactTolerance) / cellSize);
        const maxCellX = Math.floor((pin.x + contactTolerance) / cellSize);
        const minCellY = Math.floor((pin.y - contactTolerance) / cellSize);
        const maxCellY = Math.floor((pin.y + contactTolerance) / cellSize);
        for (let cellX = minCellX; cellX <= maxCellX; cellX += 1) {
            for (let cellY = minCellY; cellY <= maxCellY; cellY += 1) {
                for (const hole of holeGrid.get(`${cellX}:${cellY}`) ?? []) {
                    const distance = Math.hypot(pin.x - hole.x, pin.y - hole.y);
                    if (!nearest || distance < nearest.distance) nearest = { hole, distance };
                }
            }
        }
        if (nearest && nearest.distance <= contactTolerance) {
            const componentKey = circuitEndpointKey(pin.endpoint);
            const holeKey = circuitEndpointKey(nearest.hole.endpoint);
            unionFind.union(componentKey, holeKey);
            breadboardContacts.add(componentKey);
        }
    }

    const membersByRoot = new Map<string, CircuitPhysicalPin[]>();
    for (const pin of physicalPins) {
        const root = unionFind.find(circuitEndpointKey(pin.endpoint));
        const members = membersByRoot.get(root) ?? [];
        members.push(pin);
        membersByRoot.set(root, members);
    }

    const connectedNetRoots = Array.from(membersByRoot.entries()).filter(([, members]) => {
        const hasNonBoardPin = members.some((pin) => !isBreadboard(pin.componentId));
        const spansComponents = new Set(members.map((pin) => pin.endpoint.componentInstanceId)).size > 1;
        const memberKeys = new Set(members.map((pin) => circuitEndpointKey(pin.endpoint)));
        const hasExplicitWire = wires.some((wire) => memberKeys.has(circuitEndpointKey(wire.from)) && memberKeys.has(circuitEndpointKey(wire.to)));
        return hasNonBoardPin && (spansComponents || hasExplicitWire);
    });
    const connectedRoots = new Set(connectedNetRoots.map(([root]) => root));

    const endpointToNet: Record<string, string> = {};
    const allNets: CircuitNet[] = Array.from(membersByRoot.entries()).map(([root, members], index) => {
        const id = `N${index + 1}`;
        const rootKeys = new Set(members.map((pin) => circuitEndpointKey(pin.endpoint)));
        const connected = connectedRoots.has(root);
        if (connected) {
            for (const pin of members) endpointToNet[circuitEndpointKey(pin.endpoint)] = id;
        }
        const connectedByWire = wires.some((wire) => rootKeys.has(circuitEndpointKey(wire.from)) && rootKeys.has(circuitEndpointKey(wire.to)));
        const connectedByBreadboard = members.some((pin) => breadboardContacts.has(circuitEndpointKey(pin.endpoint)))
            || members.some(isBoardHole);
        return {
            id,
            connected,
            members: members.map((pin) => {
                const component = componentById.get(pin.endpoint.componentInstanceId);
                return {
                    componentInstanceId: pin.endpoint.componentInstanceId,
                    componentId: pin.componentId,
                    reference: component?.reference ?? component?.properties.Reference ?? component?.componentId ?? pin.componentId,
                    pinId: pin.endpoint.pinId,
                    pinNumber: pin.number,
                    pinName: pin.name,
                    isBreadboardHole: isBoardHole(pin),
                };
            }),
            connectedByWire,
            connectedByBreadboard,
        };
    });
    const nets = allNets.filter((net) => net.connected);

    let unconnectedComponentPinCount = 0;
    for (const pin of physicalPins) {
        if (isBreadboard(pin.componentId)) continue;
        const root = unionFind.find(circuitEndpointKey(pin.endpoint));
        if (!connectedRoots.has(root)) unconnectedComponentPinCount += 1;
    }

    return {
        nets,
        allNets,
        connectedNetCount: nets.length,
        breadboardContactCount: breadboardContacts.size,
        unconnectedComponentPinCount,
        danglingWireCount,
        endpointToNet,
    };
}
