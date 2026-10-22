import { useEffect, useRef, useState } from 'react';
import Editor, { type OnMount } from '@monaco-editor/react';
import { AlertTriangle, Check, CheckCircle2, Code2, Copy, Download, FileCode2, FilePlus2, Save, ShieldCheck, Trash2 } from 'lucide-react';
import type { WorkspaceState, WorkspaceCodeFile } from '../../../types/workspace';
import { languageFromFileName, starterContentForFile } from '../../../data/codeTemplates';
import './CodeEditorPanel.css';

interface CodeEditorPanelProps {
    workspace: WorkspaceState;
    onWorkspaceChange: (workspace: WorkspaceState) => void;
    onSaveProject: () => void;
}

interface CodeCheckResult {
    kind: 'success' | 'warning' | 'error';
    message: string;
}

function stripCommentsAndStrings(source: string): string {
    const output: string[] = [];
    let index = 0;
    let mode: 'code' | 'line-comment' | 'block-comment' | 'double-string' | 'single-string' = 'code';
    let escaped = false;

    while (index < source.length) {
        const current = source[index];
        const next = source[index + 1];

        if (mode === 'line-comment') {
            if (current === '\n') { output.push('\n'); mode = 'code'; }
            else output.push(' ');
            index += 1;
            continue;
        }
        if (mode === 'block-comment') {
            if (current === '*' && next === '/') { output.push('  '); index += 2; mode = 'code'; continue; }
            output.push(current === '\n' ? '\n' : ' ');
            index += 1;
            continue;
        }
        if (mode === 'double-string' || mode === 'single-string') {
            if (current === '\n') output.push('\n');
            else output.push(' ');
            if (escaped) escaped = false;
            else if (current === '\\') escaped = true;
            else if ((mode === 'double-string' && current === '"') || (mode === 'single-string' && current === "'")) mode = 'code';
            index += 1;
            continue;
        }

        if (current === '/' && next === '/') { output.push('  '); index += 2; mode = 'line-comment'; continue; }
        if (current === '/' && next === '*') { output.push('  '); index += 2; mode = 'block-comment'; continue; }
        if (current === '"') { output.push(' '); index += 1; mode = 'double-string'; escaped = false; continue; }
        if (current === "'") { output.push(' '); index += 1; mode = 'single-string'; escaped = false; continue; }
        output.push(current);
        index += 1;
    }
    return output.join('');
}

function checkCode(file: WorkspaceCodeFile): CodeCheckResult {
    if (!file.content.trim()) {
        return { kind: 'warning', message: 'This file is empty.' };
    }

    const stripped = stripCommentsAndStrings(file.content);
    const stack: string[] = [];
    const pairs: Record<string, string> = { ')': '(', ']': '[', '}': '{' };

    for (let index = 0; index < stripped.length; index += 1) {
        const char = stripped[index];
        if (char === '(' || char === '[' || char === '{') {
            stack.push(char);
        } else if (char === ')' || char === ']' || char === '}') {
            if (stack.pop() !== pairs[char]) {
                return { kind: 'error', message: `Unexpected '${char}' near character ${index + 1}.` };
            }
        }
    }

    if (stack.length > 0) {
        return { kind: 'error', message: `Missing closing '${stack[stack.length - 1] === '(' ? ')' : stack[stack.length - 1] === '[' ? ']' : '}'}'.` };
    }

    if (file.language === 'ino') {
        const missing = ['setup', 'loop'].filter((name) => !new RegExp(`\\bvoid\\s+${name}\\s*\\(`).test(stripped));
        if (missing.length > 0) {
            return { kind: 'warning', message: `Arduino sketch usually needs ${missing.map((name) => `void ${name}()`).join(' and ')}.` };
        }
    }

    return { kind: 'success', message: 'Basic delimiter checks passed. This is not a compiler or electrical simulation.' };
}

function makeNewFileName(rawName: string, files: WorkspaceCodeFile[]): string | null {
    const trimmed = rawName.trim().replace(/[\\/:*?"<>|]/g, '');
    if (!trimmed || !trimmed.includes('.')) return null;
    if (files.some((file) => file.name.toLowerCase() === trimmed.toLowerCase())) return null;
    return trimmed;
}

function CodeEditorPanel({ workspace, onWorkspaceChange, onSaveProject }: CodeEditorPanelProps) {
    const files = workspace.codeFiles?.length ? workspace.codeFiles : [];
    const activeFile = files.find((file) => file.id === workspace.activeCodeFileId) ?? files[0];
    const saveProjectRef = useRef(onSaveProject);
    const [feedback, setFeedback] = useState<CodeCheckResult | null>(null);
    const [clipboardMessage, setClipboardMessage] = useState('');
    const [cursor, setCursor] = useState({ line: 1, column: 1 });

    useEffect(() => {
        setFeedback(null);
        setCursor({ line: 1, column: 1 });
    }, [activeFile?.id]);

    useEffect(() => {
        saveProjectRef.current = onSaveProject;
    }, [onSaveProject]);


    const updateWorkspace = (nextFiles: WorkspaceCodeFile[], activeId = workspace.activeCodeFileId ?? nextFiles[0]?.id ?? null) => {
        onWorkspaceChange({ ...workspace, codeFiles: nextFiles, activeCodeFileId: activeId });
    };

    const handleSelectFile = (fileId: string) => {
        onWorkspaceChange({ ...workspace, activeCodeFileId: fileId });
    };

    const handleContentChange = (content: string) => {
        if (!activeFile) return;
        updateWorkspace(files.map((file) => file.id === activeFile.id ? { ...file, content } : file), activeFile.id);
        setFeedback(null);
        setClipboardMessage('');
    };


    const handleCreateFile = () => {
        const entered = window.prompt('New source file name (for example: sensors.h)', 'sensors.h');
        if (entered === null) return;
        const name = makeNewFileName(entered, files);
        if (!name) {
            window.alert('Choose a unique file name with an extension, such as main.cpp or sensors.h.');
            return;
        }
        const newFile: WorkspaceCodeFile = {
            id: `${name}-${Date.now()}`,
            name,
            language: languageFromFileName(name),
            content: starterContentForFile(name),
        };
        updateWorkspace([...files, newFile], newFile.id);
        setFeedback(null);
    };

    const handleDeleteFile = () => {
        if (!activeFile || files.length <= 1) {
            window.alert('A project must keep at least one source file.');
            return;
        }
        if (!window.confirm(`Delete ${activeFile.name} from this project?`)) return;
        const nextFiles = files.filter((file) => file.id !== activeFile.id);
        updateWorkspace(nextFiles, nextFiles[0]?.id ?? null);
        setFeedback(null);
    };

    const handleCopy = async () => {
        if (!activeFile) return;
        try {
            await navigator.clipboard.writeText(activeFile.content);
            setClipboardMessage('Copied source to clipboard.');
        } catch {
            setClipboardMessage('Clipboard access is unavailable. Select the editor text and copy it manually.');
        }
    };

    const handleDownload = () => {
        if (!activeFile) return;
        const blob = new Blob([activeFile.content], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = activeFile.name;
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
        setClipboardMessage(`Exported ${activeFile.name}.`);
    };

    const handleEditorMount: OnMount = (editor, monaco) => {
        const currentPosition = editor.getPosition();
        if (currentPosition) {
            setCursor({ line: currentPosition.lineNumber, column: currentPosition.column });
        }
        editor.onDidChangeCursorPosition(({ position }) => {
            setCursor({ line: position.lineNumber, column: position.column });
        });
        editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, () => {
            saveProjectRef.current();
            setClipboardMessage('Project save requested.');
        });
    };

    const handleEditorBeforeMount = (monaco: typeof import('monaco-editor')) => {
        monaco.editor.defineTheme('circuitra-dark', {
            base: 'vs-dark',
            inherit: true,
            rules: [
                { token: 'comment', foreground: '71839D', fontStyle: 'italic' },
                { token: 'keyword', foreground: 'C792EA' },
                { token: 'string', foreground: 'C3E88D' },
                { token: 'number', foreground: 'F78C6C' },
                { token: 'type', foreground: '82AAFF' },
            ],
            colors: {
                'editor.background': '#101722',
                'editor.foreground': '#D9E4F2',
                'editorLineNumber.foreground': '#52627A',
                'editorLineNumber.activeForeground': '#B8CBE5',
                'editorLineHighlightBackground': '#182435',
                'editorCursor.foreground': '#82B3FF',
                'editor.selectionBackground': '#24436D',
                'editor.inactiveSelectionBackground': '#1D3149',
                'editorIndentGuide.background1': '#1E2A3B',
                'editorIndentGuide.activeBackground1': '#3A5578',
                'editorGutter.background': '#101722',
                'minimap.background': '#101722',
            },
        });
    };

    if (!activeFile) {
        return <div className="code-editor-empty"><Code2 size={28} /><h3>No source file</h3><p>Create a firmware file to start coding.</p><button type="button" onClick={handleCreateFile}><FilePlus2 size={15} /> New file</button></div>;
    }

    return (
        <div className="code-editor-panel">
            <div className="code-editor-titlebar">
                <div className="code-editor-title">
                    <div className="code-editor-title-icon"><Code2 size={16} /></div>
                    <div><strong>Firmware</strong><span>Source files saved with this Circuitra project</span></div>
                </div>
                <div className="code-editor-actions">
                    <button type="button" onClick={() => void handleCopy()} title="Copy current source"><Copy size={14} /><span>Copy</span></button>
                    <button type="button" onClick={handleDownload} title="Export current source file"><Download size={14} /><span>Export</span></button>
                    <button type="button" className="code-check-button" onClick={() => setFeedback(checkCode(activeFile))} title="Run basic frontend checks"><ShieldCheck size={14} /><span>Check</span></button>
                </div>
            </div>

            <div className="code-file-tabs" role="tablist" aria-label="Firmware files">
                {files.map((file) => (
                    <button type="button" role="tab" aria-selected={file.id === activeFile.id} key={file.id} className={`code-file-tab ${file.id === activeFile.id ? 'active' : ''}`} onClick={() => handleSelectFile(file.id)}>
                        <FileCode2 size={14} /><span>{file.name}</span>
                    </button>
                ))}
                <button type="button" className="code-new-file-button" onClick={handleCreateFile} title="Create source file" aria-label="Create source file"><FilePlus2 size={15} /></button>
            </div>

            <div className="code-file-toolbar">
                <div><span className="code-language-dot" />{activeFile.language === 'ino' ? 'Arduino' : activeFile.language === 'cpp' ? 'C / C++' : activeFile.language === 'h' ? 'Header' : 'Text'}<span className="code-path">/ {activeFile.name}</span></div>
                <button type="button" onClick={handleDeleteFile} disabled={files.length <= 1} title={files.length <= 1 ? 'Keep at least one source file' : 'Delete current file'}><Trash2 size={13} /> Delete file</button>
            </div>

            <div className="code-editor-body">
                <div className="code-monaco-host">
                    <Editor
                        height="100%"
                        width="100%"
                        path={activeFile.id}
                        language={activeFile.language === 'ino' || activeFile.language === 'cpp' || activeFile.language === 'h' ? 'cpp' : 'plaintext'}
                        value={activeFile.content}
                        theme="circuitra-dark"
                        beforeMount={handleEditorBeforeMount}
                        onMount={handleEditorMount}
                        onChange={(value) => handleContentChange(value ?? '')}
                        options={{
                            automaticLayout: true,
                            fontSize: 13,
                            fontFamily: 'Cascadia Code, Consolas, monospace',
                            fontLigatures: true,
                            tabSize: 2,
                            insertSpaces: true,
                            minimap: { enabled: true, scale: 1 },
                            lineNumbers: 'on',
                            glyphMargin: true,
                            folding: true,
                            bracketPairColorization: { enabled: true },
                            guides: { indentation: true, bracketPairs: true },
                            renderLineHighlight: 'all',
                            scrollBeyondLastLine: false,
                            smoothScrolling: true,
                            wordWrap: 'off',
                            padding: { top: 12, bottom: 12 },
                            overviewRulerBorder: false,
                            scrollbar: { verticalScrollbarSize: 10, horizontalScrollbarSize: 10 },
                            contextmenu: true,
                            links: true,
                            readOnly: false,
                        }}
                    />
                </div>
            </div>

            {(feedback || clipboardMessage) && (
                <div className={`code-editor-feedback ${feedback?.kind ?? 'info'}`} role="status">
                    {feedback?.kind === 'success' ? <CheckCircle2 size={14} /> : feedback?.kind === 'error' || feedback?.kind === 'warning' ? <AlertTriangle size={14} /> : <Check size={14} />}
                    <span>{feedback?.message ?? clipboardMessage}</span>
                </div>
            )}

            <footer className="code-editor-statusbar">
                <span>{activeFile.language.toUpperCase()}</span>
                <span>UTF-8</span>
                <span>LF</span>
                <span>Ln {cursor.line}, Col {cursor.column}</span>
                <span className="code-editor-status-note">Local editor · compiler not connected</span>
                <button type="button" onClick={onSaveProject}><Save size={13} /> Save project</button>
            </footer>
        </div>
    );
}

export default CodeEditorPanel;
