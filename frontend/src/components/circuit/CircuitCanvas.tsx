import { useEffect, useRef, useState } from 'react';
import type { PlacedComponent } from '../../types/workspace';
import { componentLibrary } from '../../data/componentLibrary';

import './CircuitCanvas.css';


interface CircuitCanvasProps {
    placedComponents: PlacedComponent[];
    selectedComponentId: string | null;
    onSelectComponent: (instanceId: string | null) => void;
    onMoveComponent: (instanceId: string, x: number, y: number) => void;
    onDeleteComponent: (instanceId: string) => void;
    onRotateComponent: (instanceId: string) => void;
    onDoubleClickComponent: (instanceId: string) => void;
}



function CircuitCanvas({
    placedComponents,
    selectedComponentId,
    onSelectComponent,
    onMoveComponent,
    onDeleteComponent,
    onRotateComponent,
    onDoubleClickComponent,
}: CircuitCanvasProps) {

    const canvasRef = useRef<HTMLDivElement>(null);

    const [draggingComponent, setDraggingComponent] = useState<string | null>(null);

    const [dragOffset, setDragOffset] = useState({
        x: 0,
        y: 0,
    });


    const getComponentDefinition = (componentId: string) => {

        return componentLibrary.find(
            (component) => component.id === componentId
        );

    };


    const handleComponentMouseDown = (
        event: React.MouseEvent<HTMLDivElement>,
        component: PlacedComponent
    ) => {

        event.stopPropagation();

        if (!canvasRef.current) {
            return;
        }


        const rect = canvasRef.current.getBoundingClientRect();


        setDraggingComponent(component.instanceId);


        setDragOffset({
            x: event.clientX - rect.left - component.x,
            y: event.clientY - rect.top - component.y,
        });


        onSelectComponent(component.instanceId);

    };


    useEffect(() => {

        if (!draggingComponent) {
            return;
        }


        const handleMouseMove = (event: MouseEvent) => {

            if (!canvasRef.current) {
                return;
            }


            const component = placedComponents.find(
                (item) => item.instanceId === draggingComponent
            );


            if (!component) {
                return;
            }


            const rect = canvasRef.current.getBoundingClientRect();


            const x =
                event.clientX -
                rect.left -
                dragOffset.x;


            const y =
                event.clientY -
                rect.top -
                dragOffset.y;


            onMoveComponent(
                draggingComponent,
                Math.max(10, x),
                Math.max(10, y)
            );

        };


        const handleMouseUp = () => {

            setDraggingComponent(null);

        };


        document.addEventListener('mousemove', handleMouseMove);
        document.addEventListener('mouseup', handleMouseUp);


        return () => {

            document.removeEventListener('mousemove', handleMouseMove);
            document.removeEventListener('mouseup', handleMouseUp);

        };

    }, [
        draggingComponent,
        dragOffset,
        placedComponents,
        onMoveComponent,
    ]);


    const handleCanvasClick = () => {

        onSelectComponent(null);

    };


    const handleKeyDown = (
        event: React.KeyboardEvent<HTMLDivElement>
    ) => {

        if (!selectedComponentId) {
            return;
        }


        if (
            event.key === 'Delete' ||
            event.key === 'Backspace'
        ) {

            event.preventDefault();

            onDeleteComponent(selectedComponentId);

            return;

        }


        if (event.key.toLowerCase() === 'r') {

            event.preventDefault();

            onRotateComponent(selectedComponentId);

        }

    };


    return (
        <div
            ref={canvasRef}
            className="circuit-canvas"
            tabIndex={0}
            onClick={handleCanvasClick}
            onKeyDown={handleKeyDown}
        >

            <div className="canvas-grid" />


            {placedComponents.length === 0 && (

                <div className="canvas-empty-state">

                    <div className="canvas-empty-icon">
                        +
                    </div>

                    <h2>
                        Start Designing your circuit
                    </h2>

                    <p>
                        Open Components and add a component to the canvas.
                    </p>

                </div>

            )}


            {placedComponents.map((component) => {

                const definition = getComponentDefinition(
                    component.componentId
                );


                if (!definition) {
                    return null;
                }


                const isSelected =
                    selectedComponentId === component.instanceId;


                return (
                    <div
                        key={component.instanceId}
                        className={`canvas-component ${isSelected ? 'selected' : ''}`}
                        style={{
                            left: `${component.x}px`,
                            top: `${component.y}px`,
                            transform: `rotate(${component.rotation}deg)`,
                        }}
                        onMouseDown={(event) =>
                            handleComponentMouseDown(
                                event,
                                component
                            )
                        }
                        onClick={(event) => {

                            event.stopPropagation();

                            onSelectComponent(
                                component.instanceId
                            );

                        }}
                        onDoubleClick={(event) => {

                            event.stopPropagation();

                            onDoubleClickComponent(
                                component.instanceId
                            );

                        }}
                    >

                        <div className="canvas-component-body">

                            <div className="canvas-component-icon">
                                {definition.name.charAt(0)}
                            </div>

                            <div className="canvas-component-info">

                                <strong>
                                    {definition.name}
                                </strong>

                                <span>
                                    {definition.category}
                                </span>

                            </div>

                        </div>


                        {isSelected && (

                            <div className="canvas-component-actions">

                                <button
                                    onClick={(event) => {

                                        event.stopPropagation();

                                        onRotateComponent(
                                            component.instanceId
                                        );

                                    }}
                                    title="Rotate"
                                >
                                    ↻
                                </button>


                                <button
                                    onClick={(event) => {

                                        event.stopPropagation();

                                        onDeleteComponent(
                                            component.instanceId
                                        );

                                    }}
                                    title="Delete"
                                >
                                    x
                                </button>

                            </div>

                        )}

                    </div>
                );

            })}


            <div className="canvas-controls">

                <button>
                    -
                </button>

                <span>
                    100%
                </span>

                <button>
                    +
                </button>

            </div>

        </div>
    );
}


export default CircuitCanvas;