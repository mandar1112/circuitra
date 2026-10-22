import { useEffect, useState } from 'react';
import { Cable, CheckCircle2, RotateCw, Save, Trash2, Wrench } from 'lucide-react';
import type { PlacedComponent, WorkspaceState } from '../../../types/workspace';
import type { ComponentProperty } from '../../../types/component';
import { componentLibrary } from '../../../data/componentLibrary';
import { getWokwiModelSpec } from '../../../components/circuit/WokwiModel';
import './ComponentPropertiesPanel.css';

interface ComponentPropertiesPanelProps {
    workspace: WorkspaceState;
    onWorkspaceChange: (workspace: WorkspaceState) => void;
    onDeleteComponent: (instanceId: string) => void;
    onRotateComponent: (instanceId: string) => void;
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

function ComponentPropertiesPanel({ workspace, onWorkspaceChange, onDeleteComponent, onRotateComponent }: ComponentPropertiesPanelProps) {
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
    const hasWokwiVisual = Boolean(selectedComponent && getWokwiModelSpec(selectedComponent.componentId));
    const isUnavailableLegacyPart = Boolean(selectedComponent && !hasWokwiVisual && !isBreadboard);

    const propertyFields: EditableProperty[] = isUnavailableLegacyPart ? [] : (legacyDefinition?.properties ?? []).map(legacyProperty);

    const componentName = legacyDefinition?.name ?? selectedComponent?.componentId.split(':').pop() ?? 'Component';
    const componentCategory = isUnavailableLegacyPart ? 'Unsupported saved part' : legacyDefinition?.category ?? 'Wokwi part';
    const componentDescription = isUnavailableLegacyPart
        ? 'This saved component does not have a native visual in the active Wokwi Elements library. Its old project record is preserved, but it should be removed and replaced with a supported Wokwi component.'
        : legacyDefinition?.description ?? 'Circuitra breadboard model.';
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
        const initialProperties: Record<string, string> = {};
        propertyFields.forEach((property) => {
            initialProperties[property.key] = selectedComponent.properties[property.key] ?? property.defaultValue;
        });
        setDraftProperties(initialProperties);
        setDraftReference(selectedComponent.reference ?? selectedComponent.properties.Reference ?? '');
        setHasChanges(false);
        // Reinitialize only when the selected component or its loaded definition changes.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [selectedComponent?.instanceId, selectedComponent?.properties, selectedComponent?.reference, legacyDefinition?.id]);

    const handlePropertyChange = (propertyKey: string, value: string) => {
        setDraftProperties((current) => ({ ...current, [propertyKey]: value }));
        setHasChanges(true);
    };

    const handleApplyChanges = () => {
        if (!selectedComponent || !hasChanges) return;
        onWorkspaceChange({
            ...workspace,
            placedComponents: workspace.placedComponents.map((component) => component.instanceId === selectedComponent.instanceId
                ? {
                    ...component,
                    reference: draftReference.trim() || undefined,
                    properties: { ...component.properties, ...draftProperties },
                }
                : component),
        });
        setHasChanges(false);
    };

    const handleCancelChanges = () => {
        if (!selectedComponent) return;
        const initialProperties: Record<string, string> = {};
        propertyFields.forEach((property) => {
            initialProperties[property.key] = selectedComponent.properties[property.key] ?? property.defaultValue;
        });
        setDraftProperties(initialProperties);
        setDraftReference(selectedComponent.reference ?? selectedComponent.properties.Reference ?? '');
        setHasChanges(false);
    };

    if (!selectedComponent) {
        return <div className="component-properties-empty"><div className="component-properties-empty-icon"><Wrench size={24} /></div><h3>No Component Selected</h3><p>Select a component on the canvas, then double-click it or open Hardware to inspect its properties and pins.</p></div>;
    }

    const connectedPinIds = new Set((workspace.wires ?? []).flatMap((wire) => {
        const ids: string[] = [];
        if (wire.from.componentInstanceId === selectedComponent.instanceId) ids.push(wire.from.pinId);
        if (wire.to.componentInstanceId === selectedComponent.instanceId) ids.push(wire.to.pinId);
        return ids;
    }));

    return (
        <div className="component-properties-panel">
            <div className="component-properties-header">
                <div className="component-properties-title">
                    <div className="component-properties-icon">{selectedComponent.reference ?? componentName.charAt(0).toUpperCase()}</div>
                    <div><h3>{componentName}</h3><span>{componentCategory}{selectedComponent.reference ? ` · ${selectedComponent.reference}` : ''}</span></div>
                </div>
                <div className="component-properties-header-actions">
                    <button type="button" onClick={() => onRotateComponent(selectedComponent.instanceId)} title="Rotate component"><RotateCw size={14} /></button>
                    <button type="button" className="component-delete-button" onClick={() => onDeleteComponent(selectedComponent.instanceId)} title="Delete component"><Trash2 size={14} /></button>
                </div>
            </div>

            <div className="component-properties-content">
                <section className="component-properties-section">
                    <div className="component-properties-section-title">Component details</div>
                    <div className="component-properties-description">{componentDescription}</div>
                                        <div className="component-metadata-grid">
                        <div><span>Library</span><strong>{isUnavailableLegacyPart ? 'Not in active library' : isBreadboard ? 'Circuitra 2D' : 'Wokwi Elements'}</strong></div>
                        <div><span>Component ID</span><strong title={selectedComponent.componentId}>{selectedComponent.componentId.split(':').pop()}</strong></div>
                    </div>
                </section>

                <section className="component-properties-section">
                    <div className="component-properties-section-title">Instance</div>
                    <div className="component-property-field">
                        <label htmlFor="component-instance-reference">Reference</label>
                        <input id="component-instance-reference" value={draftReference} onChange={(event) => { setDraftReference(event.target.value); setHasChanges(true); }} placeholder="e.g. U1 or R1" />
                    </div>
                    <div className="component-instance-position">
                        <div><span>Position X</span><strong>{Math.round(selectedComponent.x)}</strong></div>
                        <div><span>Position Y</span><strong>{Math.round(selectedComponent.y)}</strong></div>
                        <div><span>Rotation</span><strong>{selectedComponent.rotation}°</strong></div>
                    </div>
                </section>

                <section className="component-properties-section">
                    <div className="component-properties-section-title">Properties <span className="component-properties-section-count">{propertyFields.length}</span></div>
                    {propertyFields.length === 0 ? <div className="component-properties-description">{isUnavailableLegacyPart ? 'This saved part is not available in the current Wokwi library.' : 'This component has no additional editable properties.'}</div> : (
                        <div className="component-properties-fields">
                            {propertyFields.map((property) => {
                                const value = draftProperties[property.key] ?? property.defaultValue;
                                const inputId = `component-property-${selectedComponent.instanceId}-${property.key.replace(/[^a-zA-Z0-9_-]/g, '-')}`;
                                return <div className="component-property-field" key={property.key}>
                                    <label htmlFor={inputId}>{property.name}{property.unit ? ` (${property.unit})` : ''}</label>
                                    {property.type === 'select' ? (
                                        <select id={inputId} value={value} disabled={!property.editable} onChange={(event) => handlePropertyChange(property.key, event.target.value)}>
                                            {(property.options ?? []).map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                                        </select>
                                    ) : property.type === 'boolean' ? (
                                        <select id={inputId} value={value} disabled={!property.editable} onChange={(event) => handlePropertyChange(property.key, event.target.value)}>
                                            <option value="true">Enabled</option><option value="false">Disabled</option>
                                        </select>
                                    ) : (
                                        <input id={inputId} type={property.type === 'number' || property.type === 'quantity' || property.type === 'percentage' ? 'number' : 'text'} step={property.type === 'number' || property.type === 'quantity' || property.type === 'percentage' ? 'any' : undefined} value={value} disabled={!property.editable} onChange={(event) => handlePropertyChange(property.key, event.target.value)} />
                                    )}
                                </div>;
                            })}
                        </div>
                    )}
                </section>

                <section className="component-properties-section">
                    <div className="component-properties-section-title">Pins <span className="component-properties-section-count">{pins.length}</span></div>
                    {pins.length === 0 ? <div className="component-properties-description">{isBreadboard ? 'This Circuitra breadboard model exposes individual terminal holes and power-rail holes as wire endpoints, with rows and split rails represented in the circuit connectivity graph.' : 'No pin metadata is available.'}</div> : (
                        <div className="component-pins-list">
                            {pins.slice(0, 48).map((pin) => (
                                <div className="component-pin-item" key={pin.id}>
                                    <div className="component-pin-number">{pin.number}</div>
                                    <div className="component-pin-info"><strong>{pin.name}</strong><span>{pin.electricalType}</span></div>
                                    <span className={`component-pin-status ${connectedPinIds.has(pin.id) ? 'connected' : ''}`} title={connectedPinIds.has(pin.id) ? 'Connected in this circuit' : 'Not connected'}>{connectedPinIds.has(pin.id) ? <CheckCircle2 size={14} /> : <span />}</span>
                                </div>
                            ))}
                            {pins.length > 48 && <p className="component-properties-description">Showing 48 of {pins.length} pins.</p>}
                        </div>
                    )}
                    <div className="component-connection-summary"><Cable size={14} /><span>{(workspace.wires ?? []).filter((wire) => wire.from.componentInstanceId === selectedComponent.instanceId || wire.to.componentInstanceId === selectedComponent.instanceId).length} connection(s) attached</span></div>
                </section>
            </div>

            <div className="component-properties-footer">
                <button type="button" className="component-properties-cancel" onClick={handleCancelChanges} disabled={!hasChanges}>Cancel</button>
                <button type="button" className="component-properties-apply" onClick={handleApplyChanges} disabled={!hasChanges}><Save size={14} /> Apply changes</button>
            </div>
        </div>
    );
}

export default ComponentPropertiesPanel;
