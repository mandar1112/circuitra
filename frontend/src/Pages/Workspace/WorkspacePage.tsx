
import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Code2, Cpu, FlaskConical, Folder, Home, Play, Save, Sparkles, Terminal, Wrench } from 'lucide-react';

import type { CircuitWireEndpoint, WorkspaceState } from '../../types/workspace';
import type { ComponentDefinition } from '../../types/component';
import { componentLibrary } from '../../data/componentLibrary';
import { hasComponentModel } from '../../components/circuit/WokwiModel';
import { workspaceTools } from '../../types/workspaceTools';

import CircuitCanvas from '../../components/circuit/CircuitCanvas';
import ComponentsPanel from './components/ComponentsPanel';
import ComponentPropertiesPanel from './components/ComponentPropertiesPanel';
import AIEngineeringPanel from './components/AIEngineeringPanel';
import CodeEditorPanel from './components/CodeEditorPanel';

import './WorkspacePage.css';


interface WorkspacePageProps {
    workspace: WorkspaceState;
    onWorkspaceChange: (workspace: WorkspaceState) => void;
    onBackToHome: () => void;
    projectName: string;
    onSaveProject: () => void;
}


interface ResolvedComponentDefinition {
    id: string;
    name: string;
    sourceName: string;
    library: string;
    category: string;
    description: string;
    pins: Array<{ id: string; number: string; name: string; electricalType: string }>;
    internalPinGroups?: string[][];
    properties: Array<{ name: string; value: string | number | boolean | null }>;
}

interface AddComponentOptions {
    reference?: string;
    x?: number;
    y?: number;
    rotation?: number;
    properties?: Record<string, string>;
    definition?: ResolvedComponentDefinition | null;
}

function normalizeEssentialDefinition(component: ComponentDefinition): ResolvedComponentDefinition {
    return {
        id: component.id,
        name: component.name,
        sourceName: component.name,
        library: 'Wokwi Elements',
        category: component.category,
        description: component.description,
        pins: component.pins.map((pin, index) => ({
            id: pin.id, number: pin.number || String(index + 1), name: pin.name, electricalType: pin.electricalType,
        })),
        internalPinGroups: component.internalPinGroups ?? [],
        properties: [
            { name: 'Reference', value: component.referencePrefix },
            ...component.properties.map((property) => ({ name: property.name, value: property.defaultValue })),
        ],
    };
}

function resolveComponentDefinition(componentId: string): ResolvedComponentDefinition | null {
    if (!hasComponentModel(componentId)) return null;
    const component = componentLibrary.find((item) => item.id === componentId);
    if (!component) return null;
    return normalizeEssentialDefinition(component);
}

const toolIcons = {
    project: Folder,
    components: Cpu,
    code: Code2,
    simulation: FlaskConical,
    ai: Sparkles,
    hardware: Wrench,
    console: Terminal,
};

function WorkspacePage({ workspace, onWorkspaceChange, onBackToHome, projectName, onSaveProject }: WorkspacePageProps) {
    const [panelWidth, setPanelWidth] = useState(380);
    const [connectedEndpointKeys, setConnectedEndpointKeys] = useState<Set<string>>(() => new Set());
    const handleConnectedEndpointsChange = useCallback((endpointKeys: string[]) => {
        setConnectedEndpointKeys((current) => {
            if (current.size === endpointKeys.length && endpointKeys.every((key) => current.has(key))) return current;
            return new Set(endpointKeys);
        });
    }, []);
    const [isResizingPanel, setIsResizingPanel] = useState(false);

    const workspaceRef = useRef(workspace);
    useEffect(() => {
        workspaceRef.current = workspace;
    }, [workspace]);
    const editorMode = '2d' as const;

    useEffect(() => {
        if (!isResizingPanel) {
            return;
        }

        const handleMouseMove = (event: MouseEvent) => {
            const newWidth = window.innerWidth - event.clientX;
            setPanelWidth(Math.min(Math.max(newWidth, 300), Math.max(650, window.innerWidth - 420)));
        };

        const handleMouseUp = () => setIsResizingPanel(false);

        document.addEventListener('mousemove', handleMouseMove);
        document.addEventListener('mouseup', handleMouseUp);

        return () => {
            document.removeEventListener('mousemove', handleMouseMove);
            document.removeEventListener('mouseup', handleMouseUp);
        };
    }, [isResizingPanel]);

    const handleToolClick = (toolId: WorkspaceState['activeTool']) => {
        if (!toolId) {
            return;
        }
        if (toolId === 'code') setPanelWidth((width) => Math.max(width, Math.min(620, window.innerWidth - 420)));

        const alreadyOpen = workspace.openTools.includes(toolId);

        onWorkspaceChange({
            ...workspace,
            activeTool: toolId,
            openTools: alreadyOpen ? workspace.openTools : [...workspace.openTools, toolId],
            panelOpen: true,
            panelMinimized: false,
        });
    };

    const handleTabClick = (toolId: WorkspaceState['activeTool']) => {
        if (!toolId) {
            return;
        }
        if (toolId === 'code') setPanelWidth((width) => Math.max(width, Math.min(620, window.innerWidth - 420)));

        onWorkspaceChange({
            ...workspace,
            activeTool: toolId,
            panelOpen: true,
            panelMinimized: false,
        });
    };

    const handleTabClose = (toolId: WorkspaceState['activeTool']) => {
        if (!toolId) {
            return;
        }

        const remainingTools = workspace.openTools.filter((tool) => tool !== toolId);
        const nextActiveTool = workspace.activeTool === toolId
            ? remainingTools.length > 0 ? remainingTools[remainingTools.length - 1] : null
            : workspace.activeTool;

        onWorkspaceChange({
            ...workspace,
            openTools: remainingTools,
            activeTool: nextActiveTool,
            panelOpen: remainingTools.length > 0,
            panelMinimized: false,
        });
    };

    const handlePanelClose = () => {
        onWorkspaceChange({ ...workspace, panelOpen: false, panelMinimized: false });
    };

    const handlePanelMinimize = () => {
        onWorkspaceChange({ ...workspace, panelMinimized: !workspace.panelMinimized });
    };

    const handleAddComponent = async (componentId: string, options: AddComponentOptions = {}): Promise<string | null> => {
        try {
            const definition = options.definition ?? await resolveComponentDefinition(componentId);

            if (!definition) {
                throw new Error(`Component not found: ${componentId}`);
            }

            const currentWorkspace = workspaceRef.current;
            const referenceValue = String(definition.properties?.find((property) => property.name.toLowerCase() === 'reference')?.value ?? componentLibrary.find((item) => item.id === componentId)?.referencePrefix ?? 'U');
            const prefix = referenceValue.match(/^[A-Za-z]+/)?.[0] ?? 'U';

            const usedReferences = new Set(
                currentWorkspace.placedComponents
                    .map((component) => component.reference)
                    .filter((reference): reference is string => Boolean(reference))
            );

            let referenceNumber = 1;

            while (usedReferences.has(`${prefix}${referenceNumber}`)) {
                referenceNumber += 1;
            }

            const requestedReference = options.reference?.trim();
            const reference = requestedReference && !usedReferences.has(requestedReference)
                ? requestedReference
                : `${prefix}${referenceNumber}`;
            const instanceId = `${componentId}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

            const properties = Object.fromEntries(
                (definition.properties ?? []).map((property) => [property.name, String(property.value ?? '')])
            );

            const newComponent = {
                instanceId,
                componentId,
                reference,
                x: typeof options.x === 'number' && Number.isFinite(options.x)
                    ? Math.max(10, options.x)
                    : componentId.startsWith('breadboard-')
                        ? 465 + (currentWorkspace.placedComponents.filter((item) => item.componentId.startsWith('breadboard-')).length * 30)
                        : componentId.startsWith('board-')
                            ? 185 + (currentWorkspace.placedComponents.filter((item) => item.componentId.startsWith('board-')).length * 28)
                            : 480 + (currentWorkspace.placedComponents.filter((item) => !item.componentId.startsWith('breadboard-') && !item.componentId.startsWith('board-')).length % 3) * 100,
                y: typeof options.y === 'number' && Number.isFinite(options.y)
                    ? Math.max(50, options.y)
                    : componentId.startsWith('breadboard-')
                        ? 220 + (currentWorkspace.placedComponents.filter((item) => item.componentId.startsWith('breadboard-')).length * 20)
                        : componentId.startsWith('board-')
                            ? 270 + (currentWorkspace.placedComponents.filter((item) => item.componentId.startsWith('board-')).length * 42)
                            : 275 + Math.floor(currentWorkspace.placedComponents.filter((item) => !item.componentId.startsWith('breadboard-') && !item.componentId.startsWith('board-')).length / 3) * 45,
                rotation: typeof options.rotation === 'number' && Number.isFinite(options.rotation) ? ((options.rotation % 360) + 360) % 360 : 0,
                properties: { ...properties, ...(options.properties ?? {}) },
            };

            const nextWorkspace = {
                ...currentWorkspace,
                placedComponents: [...currentWorkspace.placedComponents, newComponent],
                selectedComponentId: instanceId,
            };

            workspaceRef.current = nextWorkspace;
            onWorkspaceChange(nextWorkspace);
            return instanceId;
        } catch (error) {
            console.error('Failed to add Wokwi component:', error);
            window.alert(error instanceof Error ? error.message : 'Unable to add this component.');
            return null;
        }
    };

    const handleSelectComponent = (instanceId: string | null) => {
        onWorkspaceChange({ ...workspace, selectedComponentId: instanceId });
    };

    const handleAddWire = (from: CircuitWireEndpoint, to: CircuitWireEndpoint, color = '#e53935') => {
        const wireId = `wire-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        onWorkspaceChange({
            ...workspace,
            wires: [...(workspace.wires ?? []), { id: wireId, from, to, color }],
        });
    };

    const handleUpdateWireColor = (wireId: string, color: string) => {
        onWorkspaceChange({
            ...workspace,
            wires: (workspace.wires ?? []).map((wire) => (wire.id === wireId ? { ...wire, color } : wire)),
        });
    };

    const handleDeleteWire = (wireId: string) => {
        onWorkspaceChange({ ...workspace, wires: (workspace.wires ?? []).filter((wire) => wire.id !== wireId) });
    };

    const handleDropComponent = (componentId: string, x: number, y: number) => {
        void handleAddComponent(componentId, { x, y });
    };

    const handleMoveComponent = (instanceId: string, x: number, y: number) => {
        onWorkspaceChange({
            ...workspace,
            placedComponents: workspace.placedComponents.map((component) =>
                component.instanceId === instanceId ? { ...component, x, y } : component
            ),
        });
    };

    const handleDeleteComponent = (instanceId: string) => {
        onWorkspaceChange({
            ...workspace,
            placedComponents: workspace.placedComponents.filter((component) => component.instanceId !== instanceId),
            wires: (workspace.wires ?? []).filter((wire) => wire.from.componentInstanceId !== instanceId && wire.to.componentInstanceId !== instanceId),
            selectedComponentId: workspace.selectedComponentId === instanceId ? null : workspace.selectedComponentId,
        });
    };

    const handleRotateComponent = (instanceId: string) => {
        onWorkspaceChange({
            ...workspace,
            placedComponents: workspace.placedComponents.map((component) =>
                component.instanceId === instanceId ? { ...component, rotation: (component.rotation + 90) % 360 } : component
            ),
        });
    };

    const handleDoubleClickComponent = (instanceId: string) => {
        onWorkspaceChange({
            ...workspace,
            selectedComponentId: instanceId,
            activeTool: 'hardware',
            openTools: workspace.openTools.includes('hardware') ? workspace.openTools : [...workspace.openTools, 'hardware'],
            panelOpen: true,
            panelMinimized: false,
        });
    };

    const renderToolContent = () => {
        if (!workspace.activeTool) {
            return null;
        }

        if (workspace.activeTool === 'project') {
            return (
                <div className="tool-placeholder">
                    <div className="tool-placeholder-icon"><Folder size={24} /></div>
                    <h3>Project</h3>
                    <p>Manage your project files, source code, assets and configuration.</p>
                </div>
            );
        }

        if (workspace.activeTool === 'components') {
            return <ComponentsPanel onAddComponent={handleAddComponent} />;
        }

        if (workspace.activeTool === 'code') {
            return <CodeEditorPanel workspace={workspace} onWorkspaceChange={onWorkspaceChange} onSaveProject={onSaveProject} />;
        }

        if (workspace.activeTool === 'simulation') {
            return (
                <div className="tool-placeholder">
                    <div className="tool-placeholder-icon"><FlaskConical size={24} /></div>
                    <h3>Simulation</h3>
                    <p>Test your circuit and firmware before connecting physical hardware.</p>
                </div>
            );
        }

        if (workspace.activeTool === 'ai') {
            return <AIEngineeringPanel onAddComponent={(componentId) => handleAddComponent(componentId)} />;
        }

        if (workspace.activeTool === 'hardware') {
            return (
                <ComponentPropertiesPanel
                    workspace={workspace}
                    onWorkspaceChange={onWorkspaceChange}
                    onDeleteComponent={handleDeleteComponent}
                    onRotateComponent={handleRotateComponent}
                    connectedEndpointKeys={connectedEndpointKeys}
                />
            );
        }

        if (workspace.activeTool === 'console') {
            return (
                <div className="tool-placeholder">
                    <div className="tool-placeholder-icon"><Terminal size={24} /></div>
                    <h3>Build & Console</h3>
                    <p>Build, serial monitoring, and device deployment are not included in this frontend-only version.</p>
                </div>
            );
        }

        return null;
    };

    return (
        <div className="workspace-page">
            <header className="workspace-topbar">
                <div className="workspace-topbar-left">
                    <button type="button" className="workspace-home-button" onClick={onBackToHome} title="Back to Home" aria-label="Back to Home">
                        <Home size={17} />
                    </button>

                    <div className="workspace-project-info">
                        <div className="workspace-brand-icon">C</div>
                        <div className="workspace-project-name">
                            <strong>Circuitra</strong>
                            <span>{projectName}</span>
                        </div>
                    </div>
                </div>

                <div className="workspace-topbar-actions">
                    <button className="workspace-save-button" onClick={onSaveProject}>
                        <Save size={17} />
                        <span>Save</span>
                    </button>

                    <button className="workspace-run-button" onClick={() => handleToolClick('console')} title="Build tools are not included in this frontend-only version">
                        <Play size={17} />
                        <span>Build</span>
                    </button>
                </div>
            </header>

            <div className="workspace-body">
                <aside className="workspace-sidebar">
                    {workspaceTools.map((tool) => {
                        const Icon = toolIcons[tool.id];
                        const isActive = workspace.activeTool === tool.id && workspace.panelOpen;

                        return (
                            <button key={tool.id} className={`workspace-sidebar-item ${isActive ? 'active' : ''}`} onClick={() => handleToolClick(tool.id)} title={tool.label}>
                                <Icon size={21} />
                                <span>{tool.label}</span>
                            </button>
                        );
                    })}
                </aside>

                <main className="workspace-main">
                    <div className="workspace-main-header">
                        <div>
                            <h2>2D Circuit Workspace</h2>
                            <span>Breadboard workbench · place physical parts, snap pins to holes, and route jumper wires</span>
                        </div>
                    </div>

                    <div className="workspace-content">
                        <CircuitCanvas
                            placedComponents={workspace.placedComponents}
                            wires={workspace.wires ?? []}
                            onAddWire={handleAddWire}
                            onDeleteWire={handleDeleteWire}
                            onUpdateWireColor={handleUpdateWireColor}
                            onDropComponent={handleDropComponent}
                            onConnectedEndpointsChange={handleConnectedEndpointsChange}
                            selectedComponentId={workspace.selectedComponentId}
                            onSelectComponent={handleSelectComponent}
                            onMoveComponent={handleMoveComponent}
                            onDeleteComponent={handleDeleteComponent}
                            onRotateComponent={handleRotateComponent}
                            onDoubleClickComponent={handleDoubleClickComponent}
                        />

                        {workspace.panelOpen && (
                            <aside className={`workspace-panel ${workspace.panelMinimized ? 'minimized' : ''}`} style={{ width: workspace.panelMinimized ? '42px' : `${panelWidth}px` }}>
                                {!workspace.panelMinimized && (
                                    <div className="workspace-panel-resize-handle" onMouseDown={() => setIsResizingPanel(true)} />
                                )}

                                {!workspace.panelMinimized && (
                                    <div className="workspace-panel-tabs">
                                        <div className="workspace-panel-tab-list">
                                            {workspace.openTools.map((toolId) => {
                                                const tool = workspaceTools.find((item) => item.id === toolId);

                                                if (!tool) {
                                                    return null;
                                                }

                                                const Icon = toolIcons[tool.id];

                                                return (
                                                    <button key={tool.id} className={`workspace-panel-tab ${workspace.activeTool === tool.id ? 'active' : ''}`} onClick={() => handleTabClick(tool.id)} title={tool.label}>
                                                        <Icon size={15} />
                                                        <span>{tool.label}</span>
                                                        <span className="workspace-panel-tab-close" onClick={(event) => {
                                                            event.stopPropagation();
                                                            handleTabClose(tool.id);
                                                        }}>×</span>
                                                    </button>
                                                );
                                            })}
                                        </div>

                                        <div className="workspace-panel-actions">
                                            <button onClick={handlePanelMinimize} title="Minimize panel"><ChevronRight size={17} /></button>
                                            <button onClick={handlePanelClose} title="Close panel">×</button>
                                        </div>
                                    </div>
                                )}

                                {workspace.panelMinimized && (
                                    <div className="workspace-panel-minimized">
                                        <button onClick={handlePanelMinimize} title="Expand panel"><ChevronLeft size={17} /></button>
                                    </div>
                                )}

                                {!workspace.panelMinimized && (
                                    <div className="workspace-panel-content">{renderToolContent()}</div>
                                )}
                            </aside>
                        )}
                    </div>

                    <footer className="workspace-statusbar">
                        <span className="status-connected">Ready</span>
                        <span>Mode: {editorMode.toUpperCase()}</span>
                        <span>Components: {workspace.placedComponents.length}</span>
                        <span>Connections: {(workspace.wires ?? []).length}</span>
                        <span>Simulation: Idle</span>
                        <span className="status-version">Circuitra v0.1.0</span>
                    </footer>
                </main>
            </div>
        </div>
    );
}

export default WorkspacePage;