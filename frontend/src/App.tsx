
import { useState } from 'react';
import HomePage from './Pages/Home/HomePage';
import WorkspacePage from './Pages/Workspace/WorkspacePage';
import type { WorkspaceState } from './types/workspace';
import { componentLibrary } from './data/componentLibrary';
import { createStarterCodeFiles } from './data/codeTemplates';


function createDefaultBreadboard() {
    return {
        instanceId: 'breadboard-half-default',
        componentId: 'breadboard-half',
        reference: 'BB1',
        x: 465,
        y: 220,
        rotation: 0,
        properties: {},
    };
}

function createEmptyWorkspace(): WorkspaceState {
    return {
        editorMode: '2d',
        activeTool: 'components',
        openTools: ['components'],
        panelOpen: true,
        panelMinimized: false,
        selectedBoard: null,
        // Start with a physical 2D breadboard, following the direct-manipulation
        // workbench pattern used by Withdiode. The project remains 2D-only.
        placedComponents: [createDefaultBreadboard()],
        wires: [],
        selectedComponentId: null,
        codeFiles: createStarterCodeFiles(),
        activeCodeFileId: 'main.ino',
    };
}

function normalizeWorkspace(workspace: WorkspaceState): WorkspaceState {
    const savedComponents = workspace.placedComponents ?? [];
    const hasBreadboard = savedComponents.some((component) => component.componentId.startsWith('breadboard-'));
    // Existing saved projects get a default breadboard only if they don't already
    // contain one; all existing component coordinates and wires are preserved.
    const sourceComponents = hasBreadboard ? savedComponents : [createDefaultBreadboard(), ...savedComponents];
    const usedReferences = new Set(
        sourceComponents
            .map((component) => component.reference)
            .filter((reference): reference is string => Boolean(reference))
    );

    const placedComponents = sourceComponents.map((component) => {
        if (component.reference) {
            return component;
        }

        const definition = componentLibrary.find((item) => item.id === component.componentId);

        if (!definition) {
            return component;
        }

        let referenceNumber = 1;

        while (usedReferences.has(`${definition.referencePrefix}${referenceNumber}`)) {
            referenceNumber += 1;
        }

        const reference = `${definition.referencePrefix}${referenceNumber}`;
        usedReferences.add(reference);

        return { ...component, reference };
    });

    return {
        ...workspace,
        editorMode: '2d',
        placedComponents,
        wires: workspace.wires ?? [],
        codeFiles: workspace.codeFiles?.length ? workspace.codeFiles : createStarterCodeFiles(),
        activeCodeFileId: workspace.activeCodeFileId && workspace.codeFiles?.some((file) => file.id === workspace.activeCodeFileId)
            ? workspace.activeCodeFileId
            : (workspace.codeFiles?.[0]?.id ?? 'main.ino'),
    };
}


function App() {
    const [currentPage, setCurrentPage] = useState<'home' | 'workspace'>('home');
    const [workspace, setWorkspace] = useState<WorkspaceState>(createEmptyWorkspace);
    const [projectName, setProjectName] = useState('Untitled Project');
    const [projectFilePath, setProjectFilePath] = useState<string | null>(null);

    const handleNewProject = async () => {
        // Clear the native save-path capability when the user starts a new project.
        // A fresh project must never inherit the previously opened project's path.
        if (window.circuitra) {
            try {
                await window.circuitra.resetProjectPath();
            } catch (error) {
                console.error('Failed to reset the active project path:', error);
                window.alert(error instanceof Error ? error.message : 'Unable to start a new project safely.');
                return;
            }
        }

        setWorkspace(createEmptyWorkspace());
        setProjectName('Untitled Project');
        setProjectFilePath(null);
        setCurrentPage('workspace');
    };

    const handleOpenProject = async () => {
        if (!window.circuitra) {
            window.alert('Please open Circuitra using the Windows desktop application.');
            return;
        }

        try {
            const result = await window.circuitra.openProject();

            if (result.canceled) {
                return;
            }

            setWorkspace(normalizeWorkspace(result.project.workspace));
            setProjectName(result.project.projectName);
            setProjectFilePath(result.filePath);
            setCurrentPage('workspace');
        } catch (error) {
            console.error('Failed to open project:', error);
            window.alert(error instanceof Error ? error.message : 'Unable to open project.');
        }
    };

    const handleSaveProject = async () => {
        if (!window.circuitra) {
            window.alert('Please open Circuitra using the Windows desktop application.');
            return;
        }

        try {
            const project: CircuitraProject = {
                format: 'circuitra-project',
                schemaVersion: 1,
                projectName,
                savedAt: new Date().toISOString(),
                workspace,
            };

            const result = await window.circuitra.saveProject({
                filePath: projectFilePath,
                project,
            });

            if (result.canceled) {
                return;
            }

            setProjectFilePath(result.filePath);
        } catch (error) {
            console.error('Failed to save project:', error);
            window.alert(error instanceof Error ? error.message : 'Unable to save project.');
        }
    };

    if (currentPage === 'workspace') {
        return (
            <WorkspacePage
                workspace={workspace}
                onWorkspaceChange={setWorkspace}
                onBackToHome={() => setCurrentPage('home')}
                projectName={projectName}
                onSaveProject={handleSaveProject}
            />
        );
    }

    return (
        <div>
            <HomePage
                onNewProject={handleNewProject}
                onOpenProject={handleOpenProject}
            />
        </div>
    );
}


export default App;
