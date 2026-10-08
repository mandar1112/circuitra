
import { useState } from 'react';
import HomePage from './pages/Home/HomePage';
import WorkspacePage from './pages/Workspace/WorkspacePage';
import type { WorkspaceState } from './types/workspace';



function App() {
  const [currentPage, setCurrentPage] = useState<'home' | 'workspace'>('home');

  const [workspace, setWorkspace] = useState<WorkspaceState>({
      activeTool: null,
      openTools: [],
      panelOpen: false,
      panelMinimized: false,
      selectedBoard: null,
      placedComponents: [],
      selectedComponentId: null,
  });

  const handleNewProject = () => {
    setCurrentPage('workspace');
  };

  const handleOpenProject = () => {
    console.log('Open Project will be implemented later.');
  };

  if (currentPage === 'workspace') {
    return (
      <WorkspacePage
        workspace={workspace}
        onWorkspaceChange={setWorkspace}
      />
    );
  }

  return (
    <HomePage
      onNewProject={handleNewProject}
      onOpenProject={handleOpenProject}
    />
  );
}


export default App;