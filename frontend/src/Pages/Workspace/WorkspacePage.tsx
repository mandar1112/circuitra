
import { ArrowLeft, ChevronLeft, ChevronRight, Play, Save } from 'lucide-react';
import { workspaceTools } from '../../types/workspaceTools';
import type { WorkspaceState } from '../../types/workspace';
import './WorkspacePage.css';


interface WorkspacePageProps {
    workspace: WorkspaceState;
    onWorkspaceChange: (workspace: WorkspaceState) => void;
}


function WorkspacePage({ workspace, onWorkspaceChange }: WorkspacePageProps) {
    const activeTool = workspaceTools.find((tool) => tool.id === workspace.activeTool);

    const handleToolClick = (toolId: WorkspaceState['activeTool']) => {
        onWorkspaceChange({
            ...workspace,
            activeTool: toolId,
            panelOpen: true,
            panelMinimized: false,
        });
    };

    const handlePanelClose = () => {
        onWorkspaceChange({
            ...workspace,
            panelOpen: false,
            activeTool: null,
        });
    };

    const handlePanelMinimize = () => {
        onWorkspaceChange({
            ...workspace,
            panelMinimized: !workspace.panelMinimized,
        });
    };

    return (
        <div className="workspace-page">

            <header className="workspace-topbar">

                <div className="workspace-brand">

                    <button className="workspace-back-button"><ArrowLeft size={18} /></button>

                    <div className="workspace-brand-icon">C</div>

                    <div className="workspace-project-info">
                        <span className="workspace-brand-name">Circuitra</span>
                        <span className="workspace-project-name">Untitled Project</span>
                    </div>

                </div>

                <div className="workspace-actions">

                    <button className="workspace-action-button"><Save size={16} />Save</button>

                    <button className="workspace-run-button"><Play size={16} />Run</button>

                </div>

            </header>


            <div className="workspace-body">

                <aside className="workspace-sidebar">

                    <div className="workspace-tools">

                        {workspaceTools.map((tool) => {
                            const Icon = tool.icon;
                            const isActive = workspace.activeTool === tool.id;

                            return (
                                <button
                                    key={tool.id}
                                    className={`workspace-tool ${isActive ? 'active' : ''}`}
                                    onClick={() => handleToolClick(tool.id)}
                                    title={tool.label}
                                >
                                    <Icon size={19} />
                                    <span>{tool.label}</span>

                                </button>
                            );
                        })}

                    </div>

                </aside>


                <main className="workspace-canvas">

                    <div className="canvas-header">

                        <div>
                            <span className="canvas-title">Circuit Workspace</span>
                            <span className="canvas-subtitle">Design your IoT system</span>
                        </div>

                    </div>

                    <div className="canvas-area">

                        <div className="canvas-grid"></div>

                        <div className="canvas-empty-state">

                            <div className="canvas-empty-icon">C</div>

                            <h2>Start building your IoT system</h2>

                            <p>
                                Add components from the Components panel or use AI
                                to start designing your project.
                            </p>

                            <button className="canvas-primary-button" onClick={() => handleToolClick('components')}>
                                Open Components
                            </button>

                        </div>

                    </div>

                </main>


                {workspace.panelOpen && (

                    <aside
                        className={`workspace-panel ${workspace.panelMinimized ? 'minimized' : ''}`}>

                        <div className="workspace-panel-header">

                            <div className="workspace-panel-title">

                                {activeTool && (
                                    <>
                                        <activeTool.icon size={18} />
                                        <span>{activeTool.label}</span>
                                    </>
                                )}

                            </div>

                            <div className="workspace-panel-actions">

                                <button
                                    onClick={handlePanelMinimize}
                                    title={workspace.panelMinimized ? 'Expand panel' : 'Minimize panel'}>
                                    {workspace.panelMinimized ? (
                                        <ChevronLeft size={17} />
                                    ) : (
                                        <ChevronRight size={17} />
                                    )}
                                </button>

                                <button onClick={handlePanelClose} title="Close panel">
                                    ×
                                </button>

                            </div>

                        </div>


                        {!workspace.panelMinimized && (

                            <div className="workspace-panel-content">

                                {workspace.activeTool === 'project' && (
                                    <div className="tool-placeholder">
                                        
                                        <h3>Project</h3>
                                        
                                        <p>
                                            Manage your project files, source code,
                                            assets and configuration.
                                        </p>

                                    </div>
                                )}

                                {workspace.activeTool === 'components' && (
                                    <div className="tool-placeholder">
                                        
                                        <h3>Components</h3>
                                        
                                        <p>
                                            Browse and add boards, sensors,
                                            actuators and other IoT components.
                                        </p>

                                        <div className="component-list">
                                        
                                            <button>ESP32</button>
                                            <button>Arduino Uno</button>
                                            <button>DHT11</button>
                                            <button>HC-SR04</button>
                                            <button>LED</button>

                                        </div>

                                    </div>
                                )}

                                {workspace.activeTool === 'code' && (
                                    <div className="tool-placeholder">

                                        <h3>Code</h3>

                                        <p>
                                            Write and manage your embedded firmware.
                                        </p>

                                        <div className="code-file">

                                            <span>main.cpp</span>

                                        </div>

                                    </div>
                                )}

                                {workspace.activeTool === 'simulation' && (
                                    <div className="tool-placeholder">
                                        
                                        <h3>Simulation</h3>
                                        
                                        <p>
                                            Test your circuit and firmware before
                                            connecting physical hardware.
                                        </p>

                                    </div>
                                )}

                                {workspace.activeTool === 'ai' && (
                                    <div className="tool-placeholder">
                                        
                                        <h3>AI Engineering</h3>
                                        
                                        <p>
                                            Ask Circuitra AI to design, explain,
                                            generate or debug your IoT system.
                                        </p>

                                        <div className="ai-input">Ask Circuitra AI...</div>

                                    </div>
                                )}

                                {workspace.activeTool === 'hardware' && (
                                    <div className="tool-placeholder">
                                        
                                        <h3>Hardware</h3>
                                        
                                        <p>
                                            Connect boards, upload firmware and
                                            monitor connected devices.
                                        </p>

                                    </div>
                                )}

                                {workspace.activeTool === 'console' && (
                                    <div className="tool-placeholder">
                                        
                                        <h3>Console</h3>
                                        
                                        <p>
                                            Project logs, compiler output and
                                            hardware messages will appear here.
                                        </p>

                                    </div>
                                )}

                            </div>

                        )}

                    </aside>

                )}

            </div>


            <footer className="workspace-statusbar">

                <span className="status-connected">Ready</span>

                <span>Board: Not selected</span>

                <span>Simulation: Idle</span>

                <span className="status-version">
                    Circuitra v0.1.0
                </span>

            </footer>

        </div>
    );
}

export default WorkspacePage;