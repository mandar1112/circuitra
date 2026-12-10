export interface AgentPipelineStage {
    name: string;
    kind: string;
    purpose: string;
}

export interface AgentStatus {
    service: string;
    readyToCall: boolean;
    provider: string;
    model: string | null;
    modelInstalled?: boolean;
    providerAvailable?: boolean;
    installedModels?: string[];
    pipeline: AgentPipelineStage[];
    accuracyTarget: number;
    accuracyMeasured: boolean;
    hint?: string | null;
}

export interface SelectedComponent {
    componentId: string;
    name: string;
    category: string;
    library: string;
    role: string;
    required: boolean;
    reason: string;
    pins: Array<{ id: string; number: string; name: string; electricalType: string }>;
    properties?: Array<{ id?: string; name?: string; type?: string }>;
}

export interface AgentTraceEntry {
    agent: string;
    type: string;
    status: string;
    candidateCount?: number;
    rejectedUnknownIds?: number;
    output?: string;
}

export interface ClarificationOption {
    id: string;
    label: string;
    description: string;
    value: string;
}

export interface ComponentClarification {
    question: string;
    reason: string;
    options: ClarificationOption[];
}

export interface ComponentSelectionResult {
    requestId: string;
    status: string;
    clarification?: ComponentClarification;
    model: { provider: string; name: string | null };
    userQuery: string;
    requirements: {
        goal?: string;
        boardPreference?: string | null;
        requiredFunctions?: string[];
        componentHints?: string[];
        optionalComponentHints?: string[];
        constraints?: string[];
        ambiguities?: string[];
    };
    selectedComponents: SelectedComponent[];
    missingRequirements: string[];
    assumptions: string[];
    summary: string;
    warnings: string[];
    quality: {
        pipelineConfidenceHeuristic: number;
        heuristicDefinition: string;
        retrievedCandidateCount: number;
        validatedSelectionCount: number;
        rejectedUnknownIdCount: number;
        empiricalAccuracy: number | null;
        accuracyTarget: number;
        accuracyTargetStatus: string;
    };
    agentTrace: AgentTraceEntry[];
    nextStep: string;
}

export interface EditorCompileFile {
    name: string;
    content: string;
    language: 'ino' | 'cpp' | 'h' | 'c' | 'txt';
}

export interface EditorCompileResponse {
    success: boolean;
    fqbn: string;
    exitCode: number;
    stdout: string;
    stderr: string;
    command: string[];
    artifactDirectory: string;
    message: string;
}


export interface AIStatus {
    readyToCall: boolean;
    provider?: string;
    model?: string | null;
    modelInstalled?: boolean;
    providerAvailable?: boolean;
    availableModels?: string[];
    providerError?: string | null;
}

export interface FirmwareGenerationRequest {
    prompt: string;
    boardId?: string | null;
    framework?: string | null;
    circuit?: Record<string, unknown> | null;
    existingFiles?: Array<{
        name: string;
        content: string;
    }>;
}

export interface FirmwareGenerationResponse {
    language: string;
    filename: string;
    code: string;
    summary: string;
    warnings: string[];
}


const configuredBase = (import.meta.env.VITE_CIRCUITRA_API_URL ?? '').trim();
export const CIRCUITRA_API_BASE = (configuredBase || 'http://127.0.0.1:8000').replace(/\/+$/, '');

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
    let response: Response;
    try {
        response = await fetch(`${CIRCUITRA_API_BASE}${path}`, {
            ...init,
            headers: {
                Accept: 'application/json',
                ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
                ...init?.headers,
            },
            cache: 'no-store',
        });
    } catch (error) {
        const detail = error instanceof Error ? error.message : 'Network request failed';
        throw new Error(`Cannot reach Circuitra backend at ${CIRCUITRA_API_BASE}. Start the backend and retry. (${detail})`);
    }

    const text = await response.text();
    let body: unknown = null;
    if (text) {
        try {
            body = JSON.parse(text);
        } catch {
            body = text;
        }
    }

    if (!response.ok) {
        const detail = typeof body === 'object' && body !== null && 'detail' in body
            ? String((body as { detail: unknown }).detail)
            : typeof body === 'string' && body.trim()
                ? body.slice(0, 500)
                : `HTTP ${response.status}`;
        throw new Error(detail);
    }
    return body as T;
}

export function getAgentStatus(): Promise<AgentStatus> {
    return requestJson<AgentStatus>('/api/agents/status');
}

export function selectComponents(
    query: string,
    boardId?: string | null,
    clarificationResponse?: string | null,
): Promise<ComponentSelectionResult> {
    return requestJson<ComponentSelectionResult>('/api/agents/select-components', {
        method: 'POST',
        body: JSON.stringify({
            query: query.trim(),
            ...(boardId ? { boardId } : {}),
            ...(clarificationResponse ? { clarificationResponse } : {}),
        }),
    });
}


export function compileEditorCode(fqbn: string, files: EditorCompileFile[] ): Promise<EditorCompileResponse> {
    return requestJson<EditorCompileResponse>(
        '/api/toolchains/arduino/compile-editor',
        {
            method: 'POST',
            body: JSON.stringify({ fqbn, files }),
        },
    );
}

export function getAIStatus(): Promise<AIStatus> {
    return requestJson<AIStatus>('/api/ai/status');
}

export function generateFirmware(
    payload: FirmwareGenerationRequest,
): Promise<FirmwareGenerationResponse> {
    return requestJson<FirmwareGenerationResponse>('/api/ai/generate-code', {
        method: 'POST',
        body: JSON.stringify(payload),
    });
}

