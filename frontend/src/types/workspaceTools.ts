
import { FolderOpen, Cpu, Code2, FlaskConical, Sparkles, Usb, Terminal } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { WorkspaceTool } from './workspace';


export interface WorkspaceToolDefinition {
    id: WorkspaceTool;
    label: string;
    icon: LucideIcon;
}


export const workspaceTools: WorkspaceToolDefinition[] = [
  {
    id: 'project',
    label: 'Project',
    icon: FolderOpen,
  },
  {
    id: 'components',
    label: 'Components',
    icon: Cpu,
  },
  {
    id: 'code',
    label: 'Code',
    icon: Code2,
  },
  {
    id: 'simulation',
    label: 'Simulation',
    icon: FlaskConical,
  },
  {
    id: 'ai',
    label: 'AI',
    icon: Sparkles,
  },
  {
    id: 'hardware',
    label: 'Hardware',
    icon: Usb,
  },
  {
    id: 'console',
    label: 'Console',
    icon: Terminal,
  },
];