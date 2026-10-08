
import { useEffect, useState } from 'react';
import {
    RotateCw,
    Save,
    Trash2,
    X,
} from 'lucide-react';

import type { PlacedComponent, WorkspaceState } from '../../../types/workspace';
import { componentLibrary } from '../../../data/componentLibrary';

import './ComponentPropertiesPanel.css';


interface ComponentPropertiesPanelProps {
    workspace: WorkspaceState;
    onWorkspaceChange: (workspace: WorkspaceState) => void;
    onDeleteComponent: (instanceId: string) => void;
    onRotateComponent: (instanceId: string) => void;
}



function ComponentPropertiesPanel({
    workspace,
    onWorkspaceChange,
    onDeleteComponent,
    onRotateComponent,
}: ComponentPropertiesPanelProps) {

    const [draftProperties, setDraftProperties] = useState<Record<string, string>>({});
    const [hasChanges, setHasChanges] = useState(false);


    const selectedComponent: PlacedComponent | undefined =
        workspace.placedComponents.find(
            (component) =>
                component.instanceId === workspace.selectedComponentId
        );


    const componentDefinition = selectedComponent
        ? componentLibrary.find(
            (component) =>
                component.id === selectedComponent.componentId
        )
        : undefined;


    useEffect(() => {

        if (!selectedComponent || !componentDefinition) {
            setDraftProperties({});
            setHasChanges(false);
            return;
        }


        const initialProperties: Record<string, string> = {};


        componentDefinition.properties.forEach((property) => {

            initialProperties[property.id] =
                selectedComponent.properties[property.id] ??
                property.defaultValue;

        });


        setDraftProperties(initialProperties);
        setHasChanges(false);

    }, [
        selectedComponent?.instanceId,
        componentDefinition?.id,
    ]);


    const handlePropertyChange = (
        propertyId: string,
        value: string
    ) => {

        setDraftProperties((current) => ({
            ...current,
            [propertyId]: value,
        }));

        setHasChanges(true);

    };


    const handleApplyChanges = () => {

        if (!selectedComponent) {
            return;
        }


        onWorkspaceChange({
            ...workspace,
            placedComponents: workspace.placedComponents.map(
                (component) =>
                    component.instanceId === selectedComponent.instanceId
                        ? {
                            ...component,
                            properties: draftProperties,
                        }
                        : component
            ),
        });


        setHasChanges(false);

    };


    const handleCancelChanges = () => {

        if (!selectedComponent || !componentDefinition) {
            return;
        }


        const initialProperties: Record<string, string> = {};


        componentDefinition.properties.forEach((property) => {

            initialProperties[property.id] =
                selectedComponent.properties[property.id] ??
                property.defaultValue;

        });


        setDraftProperties(initialProperties);
        setHasChanges(false);

    };


    if (!selectedComponent || !componentDefinition) {

        return (
            <div className="component-properties-empty">

                <div className="component-properties-empty-icon">
                    <WrenchIcon />
                </div>

                <h3>
                    No Component Selected
                </h3>

                <p>
                    Double-click a component on the canvas to configure
                    its properties.
                </p>

            </div>
        );

    }


    return (
        <div className="component-properties-panel">

            <div className="component-properties-header">

                <div className="component-properties-title">

                    <div className="component-properties-icon">
                        {componentDefinition.name.charAt(0)}
                    </div>

                    <div>

                        <h3>
                            {componentDefinition.name}
                        </h3>

                        <span>
                            {componentDefinition.category}
                        </span>

                    </div>

                </div>

            </div>


            <div className="component-properties-content">

                <section className="component-properties-section">

                    <div className="component-properties-section-title">
                        Component
                    </div>

                    <div className="component-properties-description">
                        {componentDefinition.description}
                    </div>

                </section>


                <section className="component-properties-section">

                    <div className="component-properties-section-title">
                        Properties
                    </div>


                    <div className="component-properties-fields">

                        {componentDefinition.properties.map(
                            (property) => {

                                const value =
                                    draftProperties[property.id] ??
                                    property.defaultValue;


                                return (
                                    <div
                                        className="component-property-field"
                                        key={property.id}
                                    >

                                        <label>
                                            {property.name}
                                        </label>


                                        {property.type === 'select' && (

                                            <select
                                                value={value}
                                                disabled={!property.editable}
                                                onChange={(event) =>
                                                    handlePropertyChange(
                                                        property.id,
                                                        event.target.value
                                                    )
                                                }
                                            >

                                                {property.options?.map(
                                                    (option) => (

                                                        <option
                                                            key={option.value}
                                                            value={option.value}
                                                        >
                                                            {option.label}
                                                        </option>

                                                    )
                                                )}

                                            </select>

                                        )}


                                        {property.type === 'boolean' && (

                                            <select
                                                value={value}
                                                disabled={!property.editable}
                                                onChange={(event) =>
                                                    handlePropertyChange(
                                                        property.id,
                                                        event.target.value
                                                    )
                                                }
                                            >

                                                <option value="true">
                                                    Enabled
                                                </option>

                                                <option value="false">
                                                    Disabled
                                                </option>

                                            </select>

                                        )}


                                        {(
                                            property.type === 'text' ||
                                            property.type === 'number' ||
                                            property.type === 'quantity' ||
                                            property.type === 'percentage'
                                        ) && (

                                            <div className="component-property-input">

                                                <input
                                                    type={
                                                        property.type === 'number' ||
                                                        property.type === 'quantity' ||
                                                        property.type === 'percentage'
                                                            ? 'number'
                                                            : 'text'
                                                    }
                                                    value={value}
                                                    disabled={!property.editable}
                                                    onChange={(event) =>
                                                        handlePropertyChange(
                                                            property.id,
                                                            event.target.value
                                                        )
                                                    }
                                                />


                                                {property.unit && (

                                                    <span>
                                                        {property.unit}
                                                    </span>

                                                )}

                                            </div>

                                        )}

                                    </div>
                                );

                            }
                        )}

                    </div>

                </section>


                <section className="component-properties-section">

                    <div className="component-properties-section-header">

                        <div className="component-properties-section-title">
                            Pins
                        </div>

                        <span>
                            {componentDefinition.pins.length}
                        </span>

                    </div>


                    <div className="component-pins-list">

                        {componentDefinition.pins.map((pin) => (

                            <div
                                className="component-pin-item"
                                key={pin.id}
                            >

                                <div className="component-pin-number">
                                    {pin.number}
                                </div>

                                <div className="component-pin-info">

                                    <strong>
                                        {pin.name}
                                    </strong>

                                    <span>
                                        {pin.electricalType}
                                    </span>

                                </div>

                            </div>

                        ))}

                    </div>

                </section>

            </div>


            <div className="component-properties-footer">

                <div className="component-properties-footer-actions">

                    <button
                        className="component-action-button"
                        onClick={() =>
                            onRotateComponent(
                                selectedComponent.instanceId
                            )
                        }
                        title="Rotate component"
                    >
                        <RotateCw size={16} />

                        <span>
                            Rotate
                        </span>

                    </button>


                    <button
                        className="component-action-button danger"
                        onClick={() =>
                            onDeleteComponent(
                                selectedComponent.instanceId
                            )
                        }
                        title="Delete component"
                    >
                        <Trash2 size={16} />

                        <span>
                            Delete
                        </span>

                    </button>

                </div>


                {hasChanges && (

                    <div className="component-properties-unsaved">
                        Unsaved changes
                    </div>

                )}


                <div className="component-properties-save-actions">

                    <button
                        className="component-cancel-button"
                        disabled={!hasChanges}
                        onClick={handleCancelChanges}
                    >
                        <X size={16} />

                        <span>
                            Cancel
                        </span>

                    </button>


                    <button
                        className="component-apply-button"
                        disabled={!hasChanges}
                        onClick={handleApplyChanges}
                    >
                        <Save size={16} />

                        <span>
                            Apply Changes
                        </span>

                    </button>

                </div>

            </div>

        </div>
    );
}



function WrenchIcon() {

    return (
        <RotateCw size={24} />
    );

}


export default ComponentPropertiesPanel;