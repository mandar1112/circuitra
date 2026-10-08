import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Code2, Cpu, FlaskConical, Folder, Play, Save, Sparkles, Terminal, Wrench } from 'lucide-react';

import type { WorkspaceState } from '../../types/workspace';
import { workspaceTools } from '../../types/workspaceTools';

import CircuitCanvas from '../../components/circuit/CircuitCanvas';
import ComponentsPanel from './components/ComponentsPanel';
import ComponentPropertiesPanel from './components/ComponentPropertiesPanel';

import './WorkspacePage.css';


interface WorkspacePageProps {
    workspace: WorkspaceState;
    onWorkspaceChange: (workspace: WorkspaceState) => void;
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



function WorkspacePage({
    workspace,
    onWorkspaceChange,
}: WorkspacePageProps) {

    const [panelWidth, setPanelWidth] = useState(380);
    const [isResizingPanel, setIsResizingPanel] = useState(false);


    useEffect(() => {

        if (!isResizingPanel) {
            return;
        }


        const handleMouseMove = (event: MouseEvent) => {

            const newWidth = window.innerWidth - event.clientX;

            const clampedWidth = Math.min(
                Math.max(newWidth, 300),
                650
            );


            setPanelWidth(clampedWidth);

        };


        const handleMouseUp = () => {
            setIsResizingPanel(false);
        };


        document.addEventListener('mousemove', handleMouseMove);
        document.addEventListener('mouseup', handleMouseUp);


        return () => {

            document.removeEventListener('mousemove', handleMouseMove);
            document.removeEventListener('mouseup', handleMouseUp);

        };

    }, [isResizingPanel]);


    const handleToolClick = (
        toolId: WorkspaceState['activeTool']
    ) => {

        if (!toolId) {
            return;
        }


        const alreadyOpen = workspace.openTools.includes(toolId);


        onWorkspaceChange({
            ...workspace,
            activeTool: toolId,
            openTools: alreadyOpen
                ? workspace.openTools
                : [...workspace.openTools, toolId],
            panelOpen: true,
            panelMinimized: false,
        });

    };


    const handleTabClick = (
        toolId: WorkspaceState['activeTool']
    ) => {

        if (!toolId) {
            return;
        }


        onWorkspaceChange({
            ...workspace,
            activeTool: toolId,
            panelOpen: true,
            panelMinimized: false,
        });

    };


    const handleTabClose = (
        toolId: WorkspaceState['activeTool']
    ) => {

        if (!toolId) {
            return;
        }


        const remainingTools = workspace.openTools.filter(
            (tool) => tool !== toolId
        );


        let nextActiveTool = workspace.activeTool;


        if (workspace.activeTool === toolId) {

            nextActiveTool =
                remainingTools.length > 0
                    ? remainingTools[remainingTools.length - 1]
                    : null;

        }


        onWorkspaceChange({
            ...workspace,
            openTools: remainingTools,
            activeTool: nextActiveTool,
            panelOpen: remainingTools.length > 0,
            panelMinimized: false,
        });

    };


    const handlePanelClose = () => {

        onWorkspaceChange({
            ...workspace,
            panelOpen: false,
            panelMinimized: false,
        });

    };


    const handlePanelMinimize = () => {

        onWorkspaceChange({
            ...workspace,
            panelMinimized: !workspace.panelMinimized,
        });

    };


    const handleAddComponent = (componentID: string) => {

        const instanceId = `${componentID}-${Date.now()}`;

        const newComponent = {
            instanceId,
            componentId: componentID,
            x: 120 + workspace.placedComponents.length * 20,
            y: 120 + workspace.placedComponents.length * 20,
            rotation: 0,
            properties: {},
        };

        onWorkspaceChange({
            ...workspace,
            placedComponents: [
                ...workspace.placedComponents,
                newComponent,
            ],
            selectedComponentId: instanceId,
        });

    };


    const handleSelectComponent = (
        instanceId: string | null
    ) => {

        onWorkspaceChange({
            ...workspace,
            selectedComponentId: instanceId,
        });

    };


    const handleMoveComponent = (
        instanceId: string,
        x: number,
        y: number
    ) => {

        onWorkspaceChange({
            ...workspace,
            placedComponents: workspace.placedComponents.map(
                (component) =>
                    component.instanceId === instanceId
                        ? {
                            ...component,
                            x,
                            y,
                        }
                        : component
            ),
        });

    };


    const handleDeleteComponent = (
        instanceId: string
    ) => {

        onWorkspaceChange({
            ...workspace,
            placedComponents: workspace.placedComponents.filter(
                (component) =>
                    component.instanceId !== instanceId
            ),
            selectedComponentId:
                workspace.selectedComponentId === instanceId
                    ? null
                    : workspace.selectedComponentId,
        });

    };


    const handleRotateComponent = (
        instanceId: string
    ) => {

        onWorkspaceChange({
            ...workspace,
            placedComponents: workspace.placedComponents.map(
                (component) =>
                    component.instanceId === instanceId
                        ? {
                            ...component,
                            rotation:
                                (component.rotation + 90) % 360,
                        }
                        : component
            ),
        });

    };


    const handleDoubleClickComponent = (
        instanceId: string
    ) => {

        onWorkspaceChange({
            ...workspace,
            selectedComponentId: instanceId,
            activeTool: 'hardware',
            openTools: workspace.openTools.includes('hardware')
                ? workspace.openTools
                : [...workspace.openTools, 'hardware'],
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

                    <div className="tool-placeholder-icon">
                        <Folder size={24} />
                    </div>

                    <h3>
                        Project
                    </h3>

                    <p>
                        Manage your project files, source code,
                        assets and configuration.
                    </p>

                </div>
            );

        }


        if (workspace.activeTool === 'components') {

            return (
                <ComponentsPanel
                    onAddComponent={handleAddComponent}
                />
            );

        }


        if (workspace.activeTool === 'code') {

            return (
                <div className="tool-placeholder">

                    <div className="tool-placeholder-icon">
                        <Code2 size={24} />
                    </div>

                    <h3>
                        Code
                    </h3>

                    <p>
                        Write and manage your embedded firmware.
                    </p>

                    <div className="code-file">

                        <Code2 size={16} />

                        <span>
                            main.cpp
                        </span>

                    </div>

                </div>
            );

        }


        if (workspace.activeTool === 'simulation') {

            return (
                <div className="tool-placeholder">

                    <div className="tool-placeholder-icon">
                        <FlaskConical size={24} />
                    </div>

                    <h3>
                        Simulation
                    </h3>

                    <p>
                        Test your circuit and firmware before
                        connecting physical hardware.
                    </p>

                </div>
            );

        }


        if (workspace.activeTool === 'ai') {

            return (
                <div className="tool-placeholder">

                    <div className="tool-placeholder-icon">
                        <Sparkles size={24} />
                    </div>

                    <h3>
                        AI Engineering
                    </h3>

                    <p>
                        Ask Circuitra AI to design, explain,
                        generate or debug your IoT system.
                    </p>

                    <div className="ai-input">

                        <Sparkles size={16} />

                        <span>
                            Ask Circuitra AI...
                        </span>

                    </div>

                </div>
            );

        }


        if (workspace.activeTool === 'hardware') {

            return (
                <ComponentPropertiesPanel
                    workspace={workspace}
                    onWorkspaceChange={onWorkspaceChange}
                    onDeleteComponent={handleDeleteComponent}
                    onRotateComponent={handleRotateComponent}
                />
            );

        }


        if (workspace.activeTool === 'console') {

            return (
                <div className="tool-placeholder">

                    <div className="tool-placeholder-icon">
                        <Terminal size={24} />
                    </div>

                    <h3>
                        Console
                    </h3>

                    <p>
                        Project logs, compiler output and
                        hardware messages will appear here.
                    </p>

                </div>
            );

        }


        return null;

    };


    return (
        <div className="workspace-page">

            <header className="workspace-topbar">

                <div className="workspace-project-info">

                    <div className="workspace-brand-icon">
                        C
                    </div>

                    <div className="workspace-project-name">

                        <strong>
                            Circuitra
                        </strong>

                        <span>
                            Untitled Project
                        </span>

                    </div>

                </div>


                <div className="workspace-topbar-actions">

                    <button
                        className="workspace-save-button"
                        onClick={() =>
                            console.log('Save project')
                        }
                    >

                        <Save size={17} />

                        <span>
                            Save
                        </span>

                    </button>


                    <button
                        className="workspace-run-button"
                        onClick={() =>
                            console.log('Run project')
                        }
                    >

                        <Play size={17} />

                        <span>
                            Run
                        </span>

                    </button>

                </div>

            </header>


            <div className="workspace-body">

                <aside className="workspace-sidebar">

                    {workspaceTools.map((tool) => {

                        const Icon = toolIcons[tool.id];

                        const isActive =
                            workspace.activeTool === tool.id &&
                            workspace.panelOpen;


                        return (
                            <button
                                key={tool.id}
                                className={`workspace-sidebar-item ${isActive ? 'active' : ''}`}
                                onClick={() =>
                                    handleToolClick(tool.id)
                                }
                                title={tool.label}
                            >

                                <Icon size={21} />

                                <span>
                                    {tool.label}
                                </span>

                            </button>
                        );

                    })}

                </aside>


                <main className="workspace-main">

                    <div className="workspace-main-header">

                        <div>

                            <h2>
                                Circuit Workspace
                            </h2>

                            <span>
                                Design your IoT system
                            </span>

                        </div>

                    </div>


                    <div className="workspace-content">

                        <CircuitCanvas
                            placedComponents={
                                workspace.placedComponents
                            }
                            selectedComponentId={
                                workspace.selectedComponentId
                            }
                            onSelectComponent={
                                handleSelectComponent
                            }
                            onMoveComponent={
                                handleMoveComponent
                            }
                            onDeleteComponent={
                                handleDeleteComponent
                            }
                            onRotateComponent={
                                handleRotateComponent
                            }
                            onDoubleClickComponent={
                                handleDoubleClickComponent
                            }
                        />


                        {workspace.panelOpen && (

                            <aside
                                className={`workspace-panel ${workspace.panelMinimized ? 'minimized' : ''}`}
                                style={{
                                    width: workspace.panelMinimized
                                        ? '42px'
                                        : `${panelWidth}px`,
                                }}
                            >

                                {!workspace.panelMinimized && (

                                    <div
                                        className="workspace-panel-resize-handle"
                                        onMouseDown={() =>
                                            setIsResizingPanel(true)
                                        }
                                    />

                                )}


                                {!workspace.panelMinimized && (

                                    <div className="workspace-panel-tabs">

                                        <div className="workspace-panel-tab-list">

                                            {workspace.openTools.map(
                                                (toolId) => {

                                                    const tool =
                                                        workspaceTools.find(
                                                            (item) =>
                                                                item.id ===
                                                                toolId
                                                        );


                                                    if (!tool) {
                                                        return null;
                                                    }


                                                    const Icon =
                                                        toolIcons[tool.id];


                                                    return (
                                                        <button
                                                            key={tool.id}
                                                            className={`workspace-panel-tab ${workspace.activeTool === tool.id ? 'active' : ''}`}
                                                            onClick={() =>
                                                                handleTabClick(
                                                                    tool.id
                                                                )
                                                            }
                                                            title={tool.label}
                                                        >

                                                            <Icon size={15} />

                                                            <span>
                                                                {tool.label}
                                                            </span>

                                                            <span
                                                                className="workspace-panel-tab-close"
                                                                onClick={(
                                                                    event
                                                                ) => {

                                                                    event.stopPropagation();

                                                                    handleTabClose(
                                                                        tool.id
                                                                    );

                                                                }}
                                                            >
                                                                ×
                                                            </span>

                                                        </button>
                                                    );

                                                }
                                            )}

                                        </div>


                                        <div className="workspace-panel-actions">

                                            <button
                                                onClick={
                                                    handlePanelMinimize
                                                }
                                                title={
                                                    workspace.panelMinimized
                                                        ? 'Expand panel'
                                                        : 'Minimize panel'
                                                }
                                            >

                                                <ChevronRight size={17} />

                                            </button>


                                            <button
                                                onClick={
                                                    handlePanelClose
                                                }
                                                title="Close panel"
                                            >
                                                ×
                                            </button>

                                        </div>

                                    </div>

                                )}


                                {workspace.panelMinimized && (

                                    <div className="workspace-panel-minimized">

                                        <button
                                            onClick={
                                                handlePanelMinimize
                                            }
                                            title="Expand panel"
                                        >

                                            <ChevronLeft size={17} />

                                        </button>

                                    </div>

                                )}


                                {!workspace.panelMinimized && (

                                    <div className="workspace-panel-content">

                                        {renderToolContent()}

                                    </div>

                                )}

                            </aside>

                        )}

                    </div>


                    <footer className="workspace-statusbar">

                        <span className="status-connected">
                            Ready
                        </span>

                        <span>
                            Board: Not selected
                        </span>

                        <span>
                            Simulation: Idle
                        </span>

                        <span className="status-version">
                            Circuitra v0.1.0
                        </span>

                    </footer>

                </main>

            </div>

        </div>
    );
}


export default WorkspacePage;