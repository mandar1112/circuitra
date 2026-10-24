import { useEffect, useState } from 'react';
import { Cable, CheckCircle2, RotateCw, Save, Trash2, Wrench, Sliders } from 'lucide-react';
import type { PlacedComponent, WorkspaceState } from '../../../types/workspace';
import type { ComponentProperty } from '../../../types/component';
import { componentLibrary } from '../../../data/componentLibrary';
import { hasComponentModel } from '../../../components/circuit/WokwiModel';
import { isCustom2DModel } from '../../../components/circuit/Custom2DModels';
import { circuitEndpointKey } from '../../../components/circuit/circuitConnectivity';
import './ComponentPropertiesPanel.css';

interface ComponentPropertiesPanelProps {
    workspace: WorkspaceState;
    onWorkspaceChange: (workspace: WorkspaceState) => void;
    onDeleteComponent: (instanceId: string) => void;
    onRotateComponent: (instanceId: string) => void;
    connectedEndpointKeys: ReadonlySet<string>;
}

interface EditableProperty {
    key: string;
    name: string;
    defaultValue: string;
    editable: boolean;
    type?: ComponentProperty['type'];
    unit?: string;
    options?: ComponentProperty['options'];
}

function legacyProperty(property: ComponentProperty): EditableProperty {
    return {
        key: property.id,
        name: property.name,
        defaultValue: property.defaultValue,
        editable: property.editable,
        type: property.type,
        unit: property.unit,
        options: property.options,
    };
}

function ComponentPropertiesPanel({ workspace, onWorkspaceChange, onDeleteComponent, onRotateComponent, connectedEndpointKeys }: ComponentPropertiesPanelProps) {
    const [draftProperties, setDraftProperties] = useState<Record<string, string>>({});
    const [draftReference, setDraftReference] = useState('');
    const [hasChanges, setHasChanges] = useState(false);

    const selectedComponent: PlacedComponent | undefined = workspace.placedComponents.find(
        (component) => component.instanceId === workspace.selectedComponentId,
    );
    const isBreadboard = Boolean(selectedComponent?.componentId === 'breadboard-half' || selectedComponent?.componentId === 'breadboard-full');
    const legacyDefinition = selectedComponent
        ? componentLibrary.find((component) => component.id === selectedComponent.componentId)
        : undefined;
    const hasVisualModel = Boolean(selectedComponent && hasComponentModel(selectedComponent.componentId));
    const isUnavailableLegacyPart = Boolean(selectedComponent && !hasVisualModel);

    const propertyFields: EditableProperty[] = isUnavailableLegacyPart ? [] : (legacyDefinition?.properties ?? []).map(legacyProperty);

    const componentName = legacyDefinition?.name ?? selectedComponent?.componentId.split(':').pop() ?? 'Component';
    const componentCategory = isUnavailableLegacyPart ? 'Unsupported part' : legacyDefinition?.category ?? 'Hardware part';
    const componentDescription = isUnavailableLegacyPart
        ? 'This component does not have a native visual model.'
        : legacyDefinition?.description ?? 'Circuit component model.';
    const pins: Array<{ id: string; number: string; name: string; electricalType: string }> = (isUnavailableLegacyPart ? [] : legacyDefinition?.pins ?? []).map((pin) => ({
        id: pin.id,
        number: pin.number,
        name: pin.name,
        electricalType: pin.electricalType,
    }));

    useEffect(() => {
        if (!selectedComponent) {
            setDraftProperties({});
            setDraftReference('');
            setHasChanges(false);
            return;
        }
        const initialProperties: Record<string, string> = { ...selectedComponent.properties };
        propertyFields.forEach((property) => {
            if (initialProperties[property.key] === undefined) {
                initialProperties[property.key] = property.defaultValue;
            }
        });
        setDraftProperties(initialProperties);
        setDraftReference(selectedComponent.reference ?? selectedComponent.properties.Reference ?? '');
        setHasChanges(false);
    }, [selectedComponent?.instanceId, selectedComponent?.properties, selectedComponent?.reference, legacyDefinition?.id]);

    const handlePropertyChange = (propertyKey: string, value: string) => {
        setDraftProperties((current) => ({ ...current, [propertyKey]: value }));
        setHasChanges(true);
    };

    const handleLivePropertyUpdate = (propertyKey: string, value: string) => {
        if (!selectedComponent) return;
        const updatedProperties = { ...selectedComponent.properties, ...draftProperties, [propertyKey]: value };
        setDraftProperties((current) => ({ ...current, [propertyKey]: value }));
        onWorkspaceChange({
            ...workspace,
            placedComponents: workspace.placedComponents.map((component) =>
                component.instanceId === selectedComponent.instanceId
                    ? { ...component, properties: updatedProperties }
                    : component
            ),
        });
    };

    const handleApplyChanges = () => {
        if (!selectedComponent || !hasChanges) return;
        onWorkspaceChange({
            ...workspace,
            placedComponents: workspace.placedComponents.map((component) =>
                component.instanceId === selectedComponent.instanceId
                    ? {
                        ...component,
                        reference: draftReference.trim() || undefined,
                        properties: { ...component.properties, ...draftProperties },
                    }
                    : component
            ),
        });
        setHasChanges(false);
    };

    const handleCancelChanges = () => {
        if (!selectedComponent) return;
        const initialProperties: Record<string, string> = { ...selectedComponent.properties };
        propertyFields.forEach((property) => {
            if (initialProperties[property.key] === undefined) {
                initialProperties[property.key] = property.defaultValue;
            }
        });
        setDraftProperties(initialProperties);
        setDraftReference(selectedComponent.reference ?? selectedComponent.properties.Reference ?? '');
        setHasChanges(false);
    };

    if (!selectedComponent) {
        return (
            <div className="component-properties-empty">
                <div className="component-properties-empty-icon"><Wrench size={24} /></div>
                <h3>No Component Selected</h3>
                <p>Select a component on the canvas to inspect its properties, pins, and live interactive controls.</p>
            </div>
        );
    }

    // Use the same derived electrical graph as the canvas and netlist inspector.
    // This includes breadboard terminal strips, power rails, and physical pin contacts,
    // not just pins attached to explicit jumper wires.
    const connectedPinIds = new Set(pins
        .filter((pin) => connectedEndpointKeys.has(circuitEndpointKey({
            componentInstanceId: selectedComponent.instanceId,
            pinId: pin.id,
        })))
        .map((pin) => pin.id));

    const renderInteractiveControls = () => {
        const id = selectedComponent.componentId;
        const currentProps = { ...selectedComponent.properties, ...draftProperties };

        if (id === 'resistor') {
            const commonResistances = [
                { label: '220 Ω', val: '220' },
                { label: '330 Ω', val: '330' },
                { label: '1 kΩ', val: '1000' },
                { label: '4.7 kΩ', val: '4700' },
                { label: '10 kΩ', val: '10000' },
                { label: '100 kΩ', val: '100000' },
            ];
            return (
                <div className="component-interactive-section">
                    <label>Quick Resistance Presets</label>
                    <div className="component-preset-grid">
                        {commonResistances.map((preset) => (
                            <button
                                key={preset.val}
                                type="button"
                                className={`preset-chip ${currentProps.resistance === preset.val ? 'active' : ''}`}
                                onClick={() => handleLivePropertyUpdate('resistance', preset.val)}
                            >
                                {preset.label}
                            </button>
                        ))}
                    </div>
                </div>
            );
        }

        if (id === 'led' || id === 'rgb-led') {
            const colors = ['Red', 'Green', 'Blue', 'Yellow', 'Orange', 'White'];
            return (
                <div className="component-interactive-section">
                    <label>LED Color</label>
                    <div className="component-preset-grid">
                        {colors.map((color) => (
                            <button
                                key={color}
                                type="button"
                                className={`preset-chip ${currentProps.color?.toLowerCase() === color.toLowerCase() ? 'active' : ''}`}
                                onClick={() => handleLivePropertyUpdate('color', color)}
                            >
                                {color}
                            </button>
                        ))}
                    </div>
                </div>
            );
        }

        if (id === 'servo-micro') {
            const angleVal = Number(currentProps.angle || '90');
            return (
                <div className="component-interactive-section">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <label>Horn Angle</label>
                        <strong style={{ fontSize: '12px', color: '#2563eb' }}>{angleVal}°</strong>
                    </div>
                    <input
                        type="range"
                        min="0"
                        max="180"
                        value={angleVal}
                        onChange={(e) => handleLivePropertyUpdate('angle', e.target.value)}
                        style={{ width: '100%', accentColor: '#2563eb' }}
                    />
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '9px', color: '#64748b' }}>
                        <span>0°</span>
                        <span>90°</span>
                        <span>180°</span>
                    </div>
                </div>
            );
        }

        if (id === 'potentiometer' || id === 'slide-potentiometer') {
            const potVal = Number(currentProps.value || '50');
            return (
                <div className="component-interactive-section">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <label>Wiper Position</label>
                        <strong style={{ fontSize: '12px', color: '#2563eb' }}>{potVal}%</strong>
                    </div>
                    <input
                        type="range"
                        min="0"
                        max="100"
                        value={potVal}
                        onChange={(e) => handleLivePropertyUpdate('value', e.target.value)}
                        style={{ width: '100%', accentColor: '#2563eb' }}
                    />
                </div>
            );
        }

        if (id === 'sensor-hc-sr04') {
            const distVal = Number(currentProps.distance || '100');
            return (
                <div className="component-interactive-section">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <label>Simulated Target Distance</label>
                        <strong style={{ fontSize: '12px', color: '#2563eb' }}>{distVal} cm</strong>
                    </div>
                    <input
                        type="range"
                        min="2"
                        max="400"
                        value={distVal}
                        onChange={(e) => handleLivePropertyUpdate('distance', e.target.value)}
                        style={{ width: '100%', accentColor: '#2563eb' }}
                    />
                </div>
            );
        }

        if (id === 'sensor-dht22') {
            const tempVal = Number(currentProps.temperature || '24');
            const humVal = Number(currentProps.humidity || '50');
            return (
                <div className="component-interactive-section">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <label>Temperature</label>
                        <strong style={{ fontSize: '12px', color: '#2563eb' }}>{tempVal} °C</strong>
                    </div>
                    <input
                        type="range"
                        min="-40"
                        max="80"
                        value={tempVal}
                        onChange={(e) => handleLivePropertyUpdate('temperature', e.target.value)}
                        style={{ width: '100%', accentColor: '#2563eb' }}
                    />
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '8px' }}>
                        <label>Relative Humidity</label>
                        <strong style={{ fontSize: '12px', color: '#2563eb' }}>{humVal} %</strong>
                    </div>
                    <input
                        type="range"
                        min="0"
                        max="100"
                        value={humVal}
                        onChange={(e) => handleLivePropertyUpdate('humidity', e.target.value)}
                        style={{ width: '100%', accentColor: '#2563eb' }}
                    />
                </div>
            );
        }

        return null;
    };

    return (
        <div className="component-properties-panel">
            <div className="component-properties-header">
                <div className="component-properties-title">
                    <div className="component-properties-icon">{selectedComponent.reference ?? componentName.charAt(0).toUpperCase()}</div>
                    <div>
                        <h3>{componentName}</h3>
                        <span>{componentCategory}{selectedComponent.reference ? ` · ${selectedComponent.reference}` : ''}</span>
                    </div>
                </div>
                <div className="component-properties-header-actions">
                    <button type="button" onClick={() => onRotateComponent(selectedComponent.instanceId)} title="Rotate component (R)">
                        <RotateCw size={14} />
                    </button>
                    <button type="button" className="component-delete-button" onClick={() => onDeleteComponent(selectedComponent.instanceId)} title="Delete component">
                        <Trash2 size={14} />
                    </button>
                </div>
            </div>

            <div className="component-properties-content">
                <section className="component-properties-section">
                    <div className="component-properties-section-title">Component Details</div>
                    <div className="component-properties-description">{componentDescription}</div>
                    <div className="component-metadata-grid">
                        <div>
                            <span>Source</span>
                            <strong>
                                {isBreadboard ? 'Breadboard Model' : isCustom2DModel(selectedComponent.componentId) ? '2D Vector Model' : 'Wokwi Elements'}
                            </strong>
                        </div>
                        <div>
                            <span>Part ID</span>
                            <strong title={selectedComponent.componentId}>{selectedComponent.componentId.split(':').pop()}</strong>
                        </div>
                    </div>
                </section>

                {/* Direct Interactivity Section */}
                {renderInteractiveControls() && (
                    <section className="component-properties-section">
                        <div className="component-properties-section-title">
                            <Sliders size={13} style={{ marginRight: '5px' }} /> Live Interactive Controls
                        </div>
                        {renderInteractiveControls()}
                    </section>
                )}

                <section className="component-properties-section">
                    <div className="component-properties-section-title">Instance Designation</div>
                    <div className="component-property-field">
                        <label htmlFor="component-instance-reference">Reference Label</label>
                        <input
                            id="component-instance-reference"
                            value={draftReference}
                            onChange={(event) => {
                                setDraftReference(event.target.value);
                                setHasChanges(true);
                            }}
                            placeholder="e.g. U1 or R1"
                        />
                    </div>
                    <div className="component-instance-position">
                        <div><span>Position X</span><strong>{Math.round(selectedComponent.x)} px</strong></div>
                        <div><span>Position Y</span><strong>{Math.round(selectedComponent.y)} px</strong></div>
                        <div><span>Rotation</span><strong>{selectedComponent.rotation}°</strong></div>
                    </div>
                </section>

                <section className="component-properties-section">
                    <div className="component-properties-section-title">
                        Properties <span className="component-properties-section-count">{propertyFields.length}</span>
                    </div>
                    {propertyFields.length === 0 ? (
                        <div className="component-properties-description">
                            {isUnavailableLegacyPart ? 'This saved part is not available.' : 'This component has no additional editable properties.'}
                        </div>
                    ) : (
                        <div className="component-properties-fields">
                            {propertyFields.map((property) => {
                                const value = draftProperties[property.key] ?? property.defaultValue;
                                const inputId = `component-property-${selectedComponent.instanceId}-${property.key.replace(/[^a-zA-Z0-9_-]/g, '-')}`;
                                return (
                                    <div className="component-property-field" key={property.key}>
                                        <label htmlFor={inputId}>{property.name}{property.unit ? ` (${property.unit})` : ''}</label>
                                        {property.type === 'select' ? (
                                            <select
                                                id={inputId}
                                                value={value}
                                                disabled={!property.editable}
                                                onChange={(event) => handlePropertyChange(property.key, event.target.value)}
                                            >
                                                {(property.options ?? []).map((option) => (
                                                    <option key={option.value} value={option.value}>{option.label}</option>
                                                ))}
                                            </select>
                                        ) : property.type === 'boolean' ? (
                                            <select
                                                id={inputId}
                                                value={value}
                                                disabled={!property.editable}
                                                onChange={(event) => handlePropertyChange(property.key, event.target.value)}
                                            >
                                                <option value="true">Enabled</option>
                                                <option value="false">Disabled</option>
                                            </select>
                                        ) : (
                                            <input
                                                id={inputId}
                                                type={property.type === 'number' || property.type === 'quantity' || property.type === 'percentage' ? 'number' : 'text'}
                                                step={property.type === 'number' || property.type === 'quantity' || property.type === 'percentage' ? 'any' : undefined}
                                                value={value}
                                                disabled={!property.editable}
                                                onChange={(event) => handlePropertyChange(property.key, event.target.value)}
                                            />
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </section>

                <section className="component-properties-section">
                    <div className="component-properties-section-title">
                        Pins <span className="component-properties-section-count">{pins.length}</span>
                    </div>
                    {pins.length === 0 ? (
                        <div className="component-properties-description">
                            {isBreadboard
                                ? 'This breadboard model exposes individual terminal holes and power-rail holes with live snapping and net analysis.'
                                : 'No pin metadata available.'}
                        </div>
                    ) : (
                        <div className="component-pins-list">
                            {pins.slice(0, 48).map((pin) => (
                                <div className="component-pin-item" key={pin.id}>
                                    <div className="component-pin-number">{pin.number}</div>
                                    <div className="component-pin-info">
                                        <strong>{pin.name}</strong>
                                        <span>{pin.electricalType}</span>
                                    </div>
                                    <span
                                        className={`component-pin-status ${connectedPinIds.has(pin.id) ? 'connected' : ''}`}
                                        title={connectedPinIds.has(pin.id) ? 'Connected in circuit' : 'Unconnected'}
                                    >
                                        {connectedPinIds.has(pin.id) ? <CheckCircle2 size={14} /> : <span />}
                                    </span>
                                </div>
                            ))}
                            {pins.length > 48 && <p className="component-properties-description">Showing 48 of {pins.length} pins.</p>}
                        </div>
                    )}
                    <div className="component-connection-summary">
                        <Cable size={14} />
                        <span>
                            {(workspace.wires ?? []).filter(
                                (wire) =>
                                    wire.from.componentInstanceId === selectedComponent.instanceId ||
                                    wire.to.componentInstanceId === selectedComponent.instanceId
                            ).length} connection(s) attached
                        </span>
                    </div>
                </section>
            </div>

            <div className="component-properties-footer">
                <button type="button" className="component-properties-cancel" onClick={handleCancelChanges} disabled={!hasChanges}>
                    Cancel
                </button>
                <button type="button" className="component-properties-apply" onClick={handleApplyChanges} disabled={!hasChanges}>
                    <Save size={14} /> Apply Changes
                </button>
            </div>
        </div>
    );
}

export default ComponentPropertiesPanel;
