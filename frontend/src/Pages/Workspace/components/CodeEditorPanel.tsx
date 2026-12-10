
import { useEffect, useRef, useState } from 'react';
import Editor, { type OnMount } from '@monaco-editor/react';
import {
    AlertTriangle,
    Check,
    CheckCircle2,
    Code2,
    Copy,
    Cpu,
    Download,
    FileCode2,
    FilePlus2,
    LoaderCircle,
    Save,
    ShieldCheck,
    Sparkles,
    Terminal,
    Trash2,
} from 'lucide-react';
import {
    compileEditorCode,
    generateFirmware,
    getAIStatus,
    type EditorCompileResponse,
    type FirmwareGenerationResponse,
} from '../../../services/circuitraApi';
import type { WorkspaceState, WorkspaceCodeFile } from '../../../types/workspace';
import { starterContentForFile } from '../../../data/codeTemplates';
import './CodeEditorPanel.css';
import './CodeEditorPanel.ai.css';


interface CodeEditorPanelProps {
    workspace: WorkspaceState;
    onWorkspaceChange: (workspace: WorkspaceState) => void;
    onSaveProject: () => void;
}

interface CodeCheckResult {
    kind: 'success' | 'warning' | 'error';
    message: string;
}

const FILE_FORMATS: {
    language: WorkspaceCodeFile['language'];
    extension: string;
    label: string;
}[] = [
    { language: 'ino', extension: '.ino', label: 'Arduino' },
    { language: 'cpp', extension: '.cpp', label: 'C++' },
    { language: 'h', extension: '.h', label: 'Header' },
    { language: 'c', extension: '.c', label: 'C' },
    { language: 'txt', extension: '.txt', label: 'Text' },
];


function stripCommentsAndStrings(source: string): string {
    const output: string[] = [];
    let index = 0;
    let mode: 'code' | 'line-comment' | 'block-comment' | 'double-string' | 'single-string' = 'code';
    let escaped = false;

    while (index < source.length) {
        const current = source[index];
        const next = source[index + 1];

        if (mode === 'line-comment') {
            if (current === '\n') {
                output.push('\n');
                mode = 'code';
            } else {
                output.push(' ');
            }
            index += 1;
            continue;
        }

        if (mode === 'block-comment') {
            if (current === '*' && next === '/') {
                output.push('  ');
                index += 2;
                mode = 'code';
                continue;
            }
            output.push(current === '\n' ? '\n' : ' ');
            index += 1;
            continue;
        }

        if (mode === 'double-string' || mode === 'single-string') {
            if (current === '\n') output.push('\n');
            else output.push(' ');

            if (escaped) escaped = false;
            else if (current === '\\') escaped = true;
            else if (
                (mode === 'double-string' && current === '"') ||
                (mode === 'single-string' && current === "'")
            ) {
                mode = 'code';
            }

            index += 1;
            continue;
        }

        if (current === '/' && next === '/') {
            output.push('  ');
            index += 2;
            mode = 'line-comment';
            continue;
        }

        if (current === '/' && next === '*') {
            output.push('  ');
            index += 2;
            mode = 'block-comment';
            continue;
        }

        if (current === '"') {
            output.push(' ');
            index += 1;
            mode = 'double-string';
            escaped = false;
            continue;
        }

        if (current === "'") {
            output.push(' ');
            index += 1;
            mode = 'single-string';
            escaped = false;
            continue;
        }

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
    const pairs: Record<string, string> = {
        ')': '(',
        ']': '[',
        '}': '{',
    };

    for (let index = 0; index < stripped.length; index += 1) {
        const char = stripped[index];

        if (char === '(' || char === '[' || char === '{') {
            stack.push(char);
        } else if (char === ')' || char === ']' || char === '}') {
            if (stack.pop() !== pairs[char]) {
                return {
                    kind: 'error',
                    message: `Unexpected '${char}' near character ${index + 1}.`,
                };
            }
        }
    }

    if (stack.length > 0) {
        const last = stack[stack.length - 1];
        const closing = last === '(' ? ')' : last === '[' ? ']' : '}';

        return {
            kind: 'error',
            message: `Missing closing '${closing}'.`,
        };
    }

    if (file.language === 'ino') {
        const missing = ['setup', 'loop'].filter(
            (name) => !new RegExp(`\\bvoid\\s+${name}\\s*\\(`).test(stripped)
        );

        if (missing.length > 0) {
            return {
                kind: 'warning',
                message: `Arduino sketch usually needs ${missing.map((name) => `void ${name}()`).join(' and ')}.`,
            };
        }
    }

    return {
        kind: 'success',
        message: 'Basic delimiter checks passed. This is not a compiler or electrical simulation.',
    };
}

function CodeEditorPanel({ workspace, onWorkspaceChange, onSaveProject }: CodeEditorPanelProps) {
    const files = workspace.codeFiles?.length ? workspace.codeFiles : [];
    const activeFile = files.find((file) => file.id === workspace.activeCodeFileId) ?? files[0];

    const saveProjectRef = useRef(onSaveProject);

    const [feedback, setFeedback] = useState<CodeCheckResult | null>(null);
    const [clipboardMessage, setClipboardMessage] = useState('');
    const [cursor, setCursor] = useState({ line: 1, column: 1 });

    const [newFileOpen, setNewFileOpen] = useState(false);
    const [newFileBaseName, setNewFileBaseName] = useState('');
    const [newFileLanguage, setNewFileLanguage] = useState<WorkspaceCodeFile['language']>('ino');

    const [compileBusy, setCompileBusy] = useState(false);
    const [compileResult, setCompileResult] = useState<EditorCompileResponse | null>(null);
    const [compileError, setCompileError] = useState('');

    const [aiPrompt, setAiPrompt] = useState('');
    const [aiBusy, setAiBusy] = useState(false);
    const [aiReady, setAiReady] = useState<boolean | null>(null);
    const [aiError, setAiError] = useState('');
    const [aiDraft, setAiDraft] = useState<FirmwareGenerationResponse | null>(null);

    // Arduino CLI targets currently configured by the backend.
    const [selectedFqbn, setSelectedFqbn] = useState('arduino:avr:uno');

    const boardTargets: Record<string, string> = {
        'board-arduino-uno': 'arduino:avr:uno',
    };

    const detectedBoards = workspace.placedComponents.filter(
        (component) => component.componentId.startsWith('board-')
    );

    const detectedBoardId =
        detectedBoards.length === 1 ? detectedBoards[0].componentId : null;

    const detectedBoardFqbn = detectedBoardId
        ? boardTargets[detectedBoardId]
        : undefined;

    useEffect(() => {
        setFeedback(null);
        setCursor({ line: 1, column: 1 });
    }, [activeFile?.id]);

    useEffect(() => {
        saveProjectRef.current = onSaveProject;
    }, [onSaveProject]);

    useEffect(() => {
        let cancelled = false;

        getAIStatus()
            .then((status) => {
                if (!cancelled) setAiReady(status.readyToCall);
            })
            .catch(() => {
                if (!cancelled) setAiReady(false);
            });

        return () => {
            cancelled = true;
        };
    }, []);

    const updateWorkspace = (
        nextFiles: WorkspaceCodeFile[],
        activeId = workspace.activeCodeFileId ?? nextFiles[0]?.id ?? null
    ) => {
        onWorkspaceChange({
            ...workspace,
            codeFiles: nextFiles,
            activeCodeFileId: activeId,
        });
    };

    const handleSelectFile = (fileId: string) => {
        onWorkspaceChange({
            ...workspace,
            activeCodeFileId: fileId,
        });
    };

    const handleContentChange = (content: string) => {
        if (!activeFile) return;

        updateWorkspace(
            files.map((file) =>
                file.id === activeFile.id ? { ...file, content } : file
            ),
            activeFile.id
        );

        setFeedback(null);
        setClipboardMessage('');
    };

    const handleCreateFile = () => {
        setNewFileBaseName('');
        setNewFileLanguage('ino');
        setNewFileOpen(true);
    };

    const handleConfirmCreateFile = () => {
        const baseName = newFileBaseName
            .trim()
            .replace(/[\\/:*?"<>|.]/g, '');

        if (!baseName) {
            window.alert('Please enter a valid file name.');
            return;
        }

        const format = FILE_FORMATS.find(
            (item) => item.language === newFileLanguage
        );

        if (!format) return;

        const name = `${baseName}${format.extension}`;

        if (
            files.some(
                (file) => file.name.toLowerCase() === name.toLowerCase()
            )
        ) {
            window.alert('A file with this name already exists.');
            return;
        }

        const newFile: WorkspaceCodeFile = {
            id: `${name}-${crypto.randomUUID()}`,
            name,
            language: newFileLanguage,
            content: starterContentForFile(name),
        };

        updateWorkspace([...files, newFile], newFile.id);

        setNewFileOpen(false);
        setNewFileBaseName('');
        setFeedback(null);
        setClipboardMessage('');
    };

    const handleDeleteFile = () => {
        if (!activeFile || files.length <= 1) {
            window.alert('A project must keep at least one source file.');
            return;
        }

        if (!window.confirm(`Delete ${activeFile.name} from this project?`)) {
            return;
        }

        const nextFiles = files.filter(
            (file) => file.id !== activeFile.id
        );

        updateWorkspace(nextFiles, nextFiles[0]?.id ?? null);
        setFeedback(null);
    };

    const handleCopy = async () => {
        if (!activeFile) return;

        try {
            await navigator.clipboard.writeText(activeFile.content);
            setClipboardMessage('Copied source to clipboard.');
        } catch {
            setClipboardMessage(
                'Clipboard access is unavailable. Select the editor text and copy it manually.'
            );
        }
    };

    const handleDownload = () => {
        if (!activeFile) return;

        const blob = new Blob([activeFile.content], {
            type: 'text/plain;charset=utf-8',
        });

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
            setCursor({
                line: currentPosition.lineNumber,
                column: currentPosition.column,
            });
        }

        editor.onDidChangeCursorPosition(({ position }) => {
            setCursor({
                line: position.lineNumber,
                column: position.column,
            });
        });

        editor.addCommand(
            monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS,
            () => {
                saveProjectRef.current();
                setClipboardMessage('Project save requested.');
            }
        );
    };

    const handleEditorBeforeMount = (
        monaco: typeof import('monaco-editor')
    ) => {
        monaco.editor.defineTheme('circuitra-dark', {
            base: 'vs-dark',
            inherit: true,
            rules: [
                {
                    token: 'comment',
                    foreground: '71839D',
                    fontStyle: 'italic',
                },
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

    const newFileDialog = newFileOpen ? (
        <div
            className="code-file-dialog-overlay"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget) {
                    setNewFileOpen(false);
                }
            }}
        >
            <div
                className="code-file-dialog"
                role="dialog"
                aria-modal="true"
                aria-labelledby="new-file-title"
            >
                <h3 id="new-file-title">Create source file</h3>
                <p>Choose a filename and programming language.</p>

                <label htmlFor="new-file-name">File name</label>

                <input
                    id="new-file-name"
                    type="text"
                    value={newFileBaseName}
                    onChange={(event) =>
                        setNewFileBaseName(event.target.value)
                    }
                    onKeyDown={(event) => {
                        if (event.key === 'Enter') {
                            handleConfirmCreateFile();
                        }

                        if (event.key === 'Escape') {
                            setNewFileOpen(false);
                        }
                    }}
                    placeholder="e.g. sensors"
                    autoFocus
                />

                <label htmlFor="new-file-format">File format</label>

                <select
                    id="new-file-format"
                    value={newFileLanguage}
                    onChange={(event) =>
                        setNewFileLanguage(
                            event.target.value as WorkspaceCodeFile['language']
                        )
                    }
                >
                    {FILE_FORMATS.map((format) => (
                        <option
                            key={format.language}
                            value={format.language}
                        >
                            {format.extension} — {format.label}
                        </option>
                    ))}
                </select>

                <div className="code-file-dialog-preview">
                    File will be created as:{' '}
                    <strong>
                        {newFileBaseName.trim() || 'filename'}
                        {
                            FILE_FORMATS.find(
                                (item) =>
                                    item.language === newFileLanguage
                            )?.extension
                        }
                    </strong>
                </div>

                <div className="code-file-dialog-actions">
                    <button
                        type="button"
                        onClick={() => setNewFileOpen(false)}
                    >
                        Cancel
                    </button>

                    <button
                        type="button"
                        className="primary"
                        onClick={handleConfirmCreateFile}
                    >
                        <FilePlus2 size={14} />
                        Create file
                    </button>
                </div>
            </div>
        </div>
    ) : null;

    if (!activeFile) {
        return (
            <>
                <div className="code-editor-empty">
                    <Code2 size={28} />
                    <h3>No source file</h3>
                    <p>Create a firmware file to start coding.</p>

                    <button
                        type="button"
                        onClick={handleCreateFile}
                    >
                        <FilePlus2 size={15} />
                        New file
                    </button>
                </div>

                {newFileDialog}
            </>
        );
    }

    const handleGenerateFirmware = async () => {
        const prompt = aiPrompt.trim();

        if (prompt.length < 3) {
            setAiError('Describe what the firmware should do (at least 3 characters).');
            return;
        }

        setAiBusy(true);
        setAiError('');
        setAiDraft(null);

        try {
            const sourceFiles = files
                .filter((file) => ['ino', 'cpp', 'h', 'c'].includes(file.language))
                .map((file) => ({
                    name: file.name,
                    content: file.content,
                }));

            const result = await generateFirmware({
                prompt,
                boardId: detectedBoardId,
                framework: 'arduino',
                circuit: {
                    placedComponents: workspace.placedComponents,
                },
                existingFiles: sourceFiles,
            });

            setAiDraft(result);
        } catch (error) {
            setAiError(
                error instanceof Error
                    ? error.message
                    : 'Unable to generate firmware. Check the AI backend and try again.'
            );
        } finally {
            setAiBusy(false);
        }
    };

    const handleApplyGeneratedFirmware = () => {
        if (!aiDraft) return;

        const safeName = (aiDraft.filename || 'main.ino')
            .split(/[\\/]/)
            .pop()
            ?.replace(/[^a-zA-Z0-9._-]/g, '_') || 'main.ino';

        const extension = safeName.split('.').pop()?.toLowerCase() ?? 'ino';
        const languageByExtension: Record<string, WorkspaceCodeFile['language']> = {
            ino: 'ino',
            cpp: 'cpp',
            h: 'h',
            c: 'c',
            txt: 'txt',
        };
        const language = languageByExtension[extension] ?? 'ino';
        const existingFile = files.find(
            (file) => file.name.toLowerCase() === safeName.toLowerCase()
        );

        if (existingFile) {
            const confirmed = window.confirm(
                `${safeName} already exists. Replace its contents with the generated firmware?`
            );
            if (!confirmed) return;

            updateWorkspace(
                files.map((file) =>
                    file.id === existingFile.id
                        ? { ...file, content: aiDraft.code, language }
                        : file
                ),
                existingFile.id
            );
        } else {
            const generatedFile: WorkspaceCodeFile = {
                id: `${safeName}-${crypto.randomUUID()}`,
                name: safeName,
                language,
                content: aiDraft.code,
            };

            updateWorkspace([...files, generatedFile], generatedFile.id);
        }

        setAiDraft(null);
        setAiError('');
        setClipboardMessage(`Applied generated firmware as ${safeName}.`);
    };

    const handleCompile = async () => {
        setCompileError('');
        setCompileResult(null);

        if (detectedBoards.length > 1) {
            setCompileError(
                'Multiple boards detected. Keep only one board on the circuit.'
            );
            return;
        }

        if (detectedBoardId && !detectedBoardFqbn) {
            setCompileError(
                `The placed board (${detectedBoardId}) is not supported by the configured compiler yet.`
            );
            return;
        }

        if (detectedBoardFqbn && detectedBoardFqbn !== selectedFqbn) {
            setCompileError(
                'Selected compiler target does not match the board placed on the circuit.'
            );
            return;
        }

        const sourceFiles = files
            .filter((file) => ['ino', 'cpp', 'h', 'c'].includes(file.language))
            .map((file) => ({
                name: file.name,
                content: file.content,
                language: file.language,
            }));

        if (!sourceFiles.some((file) => file.language === 'ino')) {
            setCompileError('Your project needs at least one Arduino .ino file.');
            return;
        }

        try {
            setCompileBusy(true);
            const result = await compileEditorCode(selectedFqbn, sourceFiles);
            setCompileResult(result);

            if (!result.success) {
                setCompileError(result.message || 'Compilation failed.');
            }
        } catch (error) {
            setCompileError(
                error instanceof Error
                    ? error.message
                    : 'Unable to connect to the compiler.'
            );
        } finally {
            setCompileBusy(false);
        }
    };

    return (
        <div className="code-editor-panel">
            {newFileDialog}

            <div className="code-editor-titlebar">
                <div className="code-editor-title">
                    <div className="code-editor-title-icon">
                        <Code2 size={16} />
                    </div>

                    <div>
                        <strong>Firmware</strong>
                        <span>
                            Source files saved with this Circuitra project
                        </span>
                    </div>
                </div>

                <div className="code-editor-actions">
                    <button
                        type="button"
                        onClick={() => void handleCopy()}
                        title="Copy current source"
                    >
                        <Copy size={14} />
                        <span>Copy</span>
                    </button>

                    <button
                        type="button"
                        onClick={handleDownload}
                        title="Export current source file"
                    >
                        <Download size={14} />
                        <span>Export</span>
                    </button>

                    <button
                        type="button"
                        className="code-check-button"
                        onClick={() => setFeedback(checkCode(activeFile))}
                        title="Run basic frontend checks"
                    >
                        <ShieldCheck size={14} />
                        <span>Check</span>
                    </button>

                    <button
                        type="button"
                        className="code-compile-button"
                        onClick={() => void handleCompile()}
                        disabled={compileBusy}
                        title="Compile firmware using Arduino CLI"
                    >
                        {compileBusy ? (
                            <LoaderCircle size={14} className="compiler-spinner" />
                        ) : (
                            <Terminal size={14} />
                        )}
                        <span>{compileBusy ? 'Compiling...' : 'Compile'}</span>
                    </button>
                </div>
            </div>

            <div className="code-target-toolbar">
                <div className="code-target-info">
                    <Cpu size={16} />
                    <div>
                        <strong>Build target</strong>
                        <span>
                            {detectedBoardId
                                ? detectedBoardId === 'board-arduino-uno'
                                    ? 'Arduino Uno R3 detected'
                                    : `${detectedBoardId} detected · toolchain unavailable`
                                : 'No board placed · target compilation'}
                        </span>
                    </div>
                </div>

                <select
                    aria-label="Compiler target board"
                    value={selectedFqbn}
                    onChange={(event) => {
                        setSelectedFqbn(event.target.value);
                        setCompileError('');
                        setCompileResult(null);
                    }}
                >
                    <option value="arduino:avr:uno">Arduino Uno R3</option>
                    <option value="__unsupported__" disabled>
                        More board toolchains coming soon
                    </option>
                </select>
            </div>

            <div
                className="code-file-tabs"
                role="tablist"
                aria-label="Firmware files"
            >
                {files.map((file) => (
                    <button
                        type="button"
                        role="tab"
                        aria-selected={file.id === activeFile.id}
                        key={file.id}
                        className={`code-file-tab ${
                            file.id === activeFile.id ? 'active' : ''
                        }`}
                        onClick={() => handleSelectFile(file.id)}
                    >
                        <FileCode2 size={14} />
                        <span>{file.name}</span>
                    </button>
                ))}

                <button
                    type="button"
                    className="code-new-file-button"
                    onClick={handleCreateFile}
                    title="Create source file"
                    aria-label="Create source file"
                >
                    <FilePlus2 size={15} />
                </button>
            </div>

            <div className="code-file-toolbar">
                <div>
                    <span className="code-language-dot" />

                    {
                        FILE_FORMATS.find(
                            (item) => item.language === activeFile.language
                        )?.label ?? 'Text'
                    }

                    <span className="code-path">
                        / {activeFile.name}
                    </span>
                </div>

                <button
                    type="button"
                    onClick={handleDeleteFile}
                    disabled={files.length <= 1}
                    title={
                        files.length <= 1
                            ? 'Keep at least one source file'
                            : 'Delete current file'
                    }
                >
                    <Trash2 size={13} />
                    Delete file
                </button>
            </div>

            <section className="firmware-ai-panel" aria-label="AI firmware assistant">
                <div className="firmware-ai-heading">
                    <div className="firmware-ai-title">
                        <Sparkles size={16} />
                        <div>
                            <strong>AI Firmware Assistant</strong>
                            <span>
                                {aiReady === null
                                    ? 'Checking AI service...'
                                    : aiReady
                                        ? 'AI service ready'
                                        : 'AI service unavailable or model not ready'}
                            </span>
                        </div>
                    </div>
                    <span className={`firmware-ai-status ${aiReady ? 'ready' : 'unavailable'}`}>
                        {aiReady === null ? 'Checking' : aiReady ? 'Ready' : 'Unavailable'}
                    </span>
                </div>

                <label className="firmware-ai-label" htmlFor="firmware-ai-prompt">
                    What should this firmware do?
                </label>
                <textarea
                    id="firmware-ai-prompt"
                    className="firmware-ai-prompt"
                    value={aiPrompt}
                    onChange={(event) => setAiPrompt(event.target.value)}
                    placeholder="Example: Read temperature from the connected sensor and print the value to the Serial Monitor every second."
                    rows={3}
                    maxLength={8000}
                />

                <div className="firmware-ai-actions">
                    <span className="firmware-ai-context">
                        Context: {detectedBoardId ?? 'No board detected'} · {files.length} project file(s)
                    </span>
                    <button
                        type="button"
                        className="firmware-ai-generate"
                        onClick={() => void handleGenerateFirmware()}
                        disabled={aiBusy || aiPrompt.trim().length < 3}
                    >
                        {aiBusy ? (
                            <LoaderCircle size={14} className="compiler-spinner" />
                        ) : (
                            <Sparkles size={14} />
                        )}
                        {aiBusy ? 'Generating...' : 'Generate Firmware'}
                    </button>
                </div>

                {aiError && (
                    <div className="firmware-ai-error" role="alert">
                        <AlertTriangle size={14} />
                        <span>{aiError}</span>
                    </div>
                )}

                {aiDraft && (
                    <div className="firmware-ai-preview">
                        <div className="firmware-ai-preview-heading">
                            <div>
                                <strong>Generated preview</strong>
                                <span>{aiDraft.filename} · {aiDraft.language}</span>
                            </div>
                            <span className="firmware-ai-draft-note">Not applied yet</span>
                        </div>

                        {aiDraft.summary && (
                            <p className="firmware-ai-summary">{aiDraft.summary}</p>
                        )}

                        {aiDraft.warnings?.length > 0 && (
                            <ul className="firmware-ai-warnings">
                                {aiDraft.warnings.map((warning, index) => (
                                    <li key={`${index}-${warning}`}>{warning}</li>
                                ))}
                            </ul>
                        )}

                        <pre className="firmware-ai-code">{aiDraft.code}</pre>

                        <div className="firmware-ai-preview-actions">
                            <button
                                type="button"
                                className="firmware-ai-apply"
                                onClick={handleApplyGeneratedFirmware}
                            >
                                <Check size={14} />
                                Apply generated file
                            </button>
                            <button
                                type="button"
                                className="firmware-ai-discard"
                                onClick={() => setAiDraft(null)}
                            >
                                Discard
                            </button>
                        </div>
                    </div>
                )}
            </section>

            <div className="code-editor-body">
                <div className="code-monaco-host">
                    <Editor
                        height="100%"
                        width="100%"
                        path={activeFile.id}
                        language={
                            activeFile.language === 'ino' ||
                            activeFile.language === 'cpp' ||
                            activeFile.language === 'h'
                                ? 'cpp'
                                : activeFile.language === 'c'
                                    ? 'c'
                                    : 'plaintext'
                        }
                        value={activeFile.content}
                        theme="circuitra-dark"
                        beforeMount={handleEditorBeforeMount}
                        onMount={handleEditorMount}
                        onChange={(value) =>
                            handleContentChange(value ?? '')
                        }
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
                            guides: {
                                indentation: true,
                                bracketPairs: true,
                            },
                            renderLineHighlight: 'all',
                            scrollBeyondLastLine: false,
                            smoothScrolling: true,
                            wordWrap: 'off',
                            padding: { top: 12, bottom: 12 },
                            overviewRulerBorder: false,
                            scrollbar: {
                                verticalScrollbarSize: 10,
                                horizontalScrollbarSize: 10,
                            },
                            contextmenu: true,
                            links: true,
                            readOnly: false,
                        }}
                    />
                </div>
            </div>

            <section className="compiler-terminal" aria-label="Compiler output">
                <div className="compiler-terminal-header">
                    <div>
                        <Terminal size={15} />
                        <strong>Compiler Output</strong>
                        <span>Arduino CLI</span>
                    </div>

                    <span
                        className={`compiler-status ${
                            compileBusy
                                ? 'running'
                                : compileResult?.success
                                    ? 'success'
                                    : compileError || compileResult
                                        ? 'failed'
                                        : 'idle'
                        }`}
                    >
                        {compileBusy
                            ? 'Compiling'
                            : compileResult?.success
                                ? 'Build successful'
                                : compileError || compileResult
                                    ? 'Build failed'
                                    : 'Ready'}
                    </span>
                </div>

                <div className="compiler-terminal-body">
                    {compileBusy && (
                        <div className="compiler-terminal-empty">
                            <LoaderCircle size={17} className="compiler-spinner" />
                            Compiling firmware for {selectedFqbn}...
                        </div>
                    )}

                    {!compileBusy && !compileResult && !compileError && (
                        <div className="compiler-terminal-empty">
                            Ready to compile. Select a target and click Compile.
                        </div>
                    )}

                    {compileError && (
                        <div className="compiler-message error" role="alert">
                            <AlertTriangle size={15} />
                            <span>{compileError}</span>
                        </div>
                    )}

                    {compileResult?.success && (
                        <div className="compiler-message success">
                            <CheckCircle2 size={15} />
                            <span>
                                {compileResult.message || 'Compilation completed successfully.'}
                            </span>
                        </div>
                    )}

                    {compileResult?.stdout && (
                        <pre className="compiler-log">{compileResult.stdout}</pre>
                    )}

                    {compileResult?.stderr && (
                        <pre className="compiler-log compiler-stderr">
                            {compileResult.stderr}
                        </pre>
                    )}

                    {compileResult?.command?.length ? (
                        <details className="compiler-command">
                            <summary>Compiler command</summary>
                            <code>{compileResult.command.join(' ')}</code>
                        </details>
                    ) : null}
                </div>
            </section>

            {(feedback || clipboardMessage) && (
                <div
                    className={`code-editor-feedback ${
                        feedback?.kind ?? 'info'
                    }`}
                    role="status"
                >
                    {feedback?.kind === 'success' ? (
                        <CheckCircle2 size={14} />
                    ) : feedback?.kind === 'error' ||
                      feedback?.kind === 'warning' ? (
                        <AlertTriangle size={14} />
                    ) : (
                        <Check size={14} />
                    )}

                    <span>
                        {feedback?.message ?? clipboardMessage}
                    </span>
                </div>
            )}

            <footer className="code-editor-statusbar">
                <span>{activeFile.language.toUpperCase()}</span>
                <span>UTF-8</span>
                <span>LF</span>
                <span>
                    Ln {cursor.line}, Col {cursor.column}
                </span>

                <span className="code-editor-status-note">
                    Arduino CLI · Ready
                </span>

                <button
                    type="button"
                    onClick={onSaveProject}
                >
                    <Save size={13} />
                    Save project
                </button>
            </footer>
        </div>
    );
}

export default CodeEditorPanel;
