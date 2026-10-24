import { useCallback, useEffect, useMemo, useState } from 'react';
import {
    AlertTriangle,
    CheckCircle2,
    CircleHelp,
    Cpu,
    LoaderCircle,
    Plus,
    RefreshCw,
    Sparkles,
    Workflow,
} from 'lucide-react';

import { componentLibrary } from '../../../data/componentLibrary';
import { hasComponentModel } from '../../../components/circuit/WokwiModel';
import {
    getAgentStatus,
    selectComponents,
    type AgentStatus,
    type ComponentSelectionResult,
    type ClarificationOption,
    type SelectedComponent,
} from '../../../services/circuitraApi';
import './AIEngineeringPanel.css';

interface AIEngineeringPanelProps {
    onAddComponent: (componentId: string) => Promise<string | null>;
}

const DEFAULT_REQUEST = 'Build a parking assistant that warns me when a vehicle gets too close.';

const AGENT_LABELS: Record<string, string> = {
    ambiguity_detection: 'Goal clarification',
    requirements_analysis: 'Requirements analysis',
    catalogue_retrieval: 'Catalogue retrieval',
    component_selection: 'AI component selection',
    selection_repair: 'Selection repair',
    catalogue_validation: 'Catalogue validation',
};

function formatModelStatus(status: AgentStatus | null): string {
    if (!status) return 'Checking backend and local model…';
    if (status.readyToCall) return `${status.provider} · ${status.model ?? 'model ready'}`;
    if (!status.providerAvailable) return 'Backend is running, but Ollama is not reachable.';
    if (!status.modelInstalled) return `Configured model is not installed: ${status.model ?? 'no model selected'}.`;
    return status.hint || 'AI service is not ready yet. Check backend/.env and Ollama.';
}

function isCanvasSupported(component: SelectedComponent): boolean {
    return componentLibrary.some((entry) => entry.id === component.componentId)
        && hasComponentModel(component.componentId);
}

function ComponentRecommendation({
    component,
    added,
    onAdd,
    adding,
}: {
    component: SelectedComponent;
    added: boolean;
    onAdd: (component: SelectedComponent) => void;
    adding: boolean;
}) {
    const supported = isCanvasSupported(component);
    const pinNames = component.pins.slice(0, 6).map((pin) => pin.name || pin.id);

    return (
        <article className="ai-component-card">
            <div className="ai-component-card-header">
                <span className="ai-component-avatar"><Cpu size={17} /></span>
                <div className="ai-component-title">
                    <strong>{component.name}</strong>
                    <span>{component.category} · {component.componentId}</span>
                </div>
                <span className={`ai-required-tag ${component.required ? 'required' : 'optional'}`}>
                    {component.required ? 'Required' : 'Optional'}
                </span>
            </div>
            <div className="ai-component-role">{component.role}</div>
            <p className="ai-component-reason">{component.reason}</p>
            {pinNames.length > 0 && (
                <div className="ai-component-pins">
                    <span>Pins</span>
                    {pinNames.join(' · ')}{component.pins.length > pinNames.length ? ' · …' : ''}
                </div>
            )}
            <div className="ai-component-card-footer">
                <span className={supported ? 'ai-model-supported' : 'ai-model-unsupported'}>
                    {supported ? '2D canvas model available' : 'No canvas model available yet'}
                </span>
                <button
                    type="button"
                    className="ai-add-single-button"
                    disabled={!supported || added || adding}
                    onClick={() => onAdd(component)}
                >
                    {added ? <CheckCircle2 size={14} /> : <Plus size={14} />}
                    {added ? 'Added' : adding ? 'Adding…' : 'Add'}
                </button>
            </div>
        </article>
    );
}

function AIEngineeringPanel({ onAddComponent }: AIEngineeringPanelProps) {
    const [status, setStatus] = useState<AgentStatus | null>(null);
    const [statusError, setStatusError] = useState('');
    const [query, setQuery] = useState(DEFAULT_REQUEST);
    const [result, setResult] = useState<ComponentSelectionResult | null>(null);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');
    const [isSelecting, setIsSelecting] = useState(false);
    const [addingId, setAddingId] = useState<string | null>(null);
    const [addedIds, setAddedIds] = useState<Set<string>>(() => new Set());

    const refreshStatus = useCallback(async () => {
        setStatusError('');
        try {
            setStatus(await getAgentStatus());
        } catch (cause) {
            setStatus(null);
            setStatusError(cause instanceof Error ? cause.message : 'Unable to check the Circuitra backend.');
        }
    }, []);

    useEffect(() => {
        void refreshStatus();
    }, [refreshStatus]);

    const supportedCount = useMemo(
        () => result?.selectedComponents.filter(isCanvasSupported).length ?? 0,
        [result],
    );

    const runSelection = async (clarificationResponse?: string) => {
        if (query.trim().length < 3 || isSelecting) return;
        setIsSelecting(true);
        setError('');
        setNotice('');
        setAddedIds(new Set());
        try {
            const next = await selectComponents(query, undefined, clarificationResponse);
            setResult(next);
        } catch (cause) {
            setError(cause instanceof Error ? cause.message : 'Component selection failed.');
            setResult(null);
        } finally {
            setIsSelecting(false);
            void refreshStatus();
        }
    };

    const addOne = async (component: SelectedComponent) => {
        if (!isCanvasSupported(component) || addedIds.has(component.componentId) || addingId) return;
        setAddingId(component.componentId);
        setNotice('');
        try {
            const instanceId = await onAddComponent(component.componentId);
            if (instanceId) {
                setAddedIds((current) => new Set(current).add(component.componentId));
                setNotice(`${component.name} was added to the circuit canvas.`);
            }
        } finally {
            setAddingId(null);
        }
    };

    const addAllSupported = async () => {
        if (!result || addingId) return;
        const candidates = result.selectedComponents.filter(
            (component) => isCanvasSupported(component) && !addedIds.has(component.componentId),
        );
        let addedCount = 0;
        const failed: string[] = [];
        for (const component of candidates) {
            setAddingId(component.componentId);
            try {
                const instanceId = await onAddComponent(component.componentId);
                if (instanceId) {
                    setAddedIds((current) => new Set(current).add(component.componentId));
                    addedCount += 1;
                } else {
                    failed.push(component.name);
                }
            } catch {
                failed.push(component.name);
            }
        }
        setAddingId(null);
        setNotice(failed.length
            ? `Added ${addedCount} component(s). Could not add: ${failed.join(', ')}.`
            : addedCount
                ? `Added ${addedCount} selected component(s) to the circuit canvas.`
                : 'All supported selected components have already been added.');
    };

    return (
        <section className="ai-engineering-panel" aria-labelledby="ai-engineering-title">
            <header className="ai-panel-heading">
                <div className="ai-panel-heading-icon"><Sparkles size={19} /></div>
                <div>
                    <h3 id="ai-engineering-title">AI Engineering Assistant</h3>
                    <p>Translate an IoT idea into a catalogue-grounded component shortlist.</p>
                </div>
            </header>

            <div className={`ai-live-status ${status?.readyToCall ? 'ready' : 'not-ready'}`} role="status">
                <span className="ai-live-status-dot" />
                <div className="ai-live-status-copy">
                    <strong>{status?.readyToCall ? 'AI agent service ready' : 'AI service status'}</strong>
                    <span>{statusError || formatModelStatus(status)}</span>
                </div>
                <button type="button" className="ai-icon-button" onClick={() => void refreshStatus()} title="Refresh AI status" aria-label="Refresh AI status">
                    <RefreshCw size={14} />
                </button>
            </div>

            <form className="ai-selection-form" onSubmit={(event) => { event.preventDefault(); void runSelection(); }}>
                <label htmlFor="ai-project-request">Describe your IoT project</label>
                <textarea
                    id="ai-project-request"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    rows={5}
                    maxLength={4000}
                    placeholder="Example: Build a parking assistant that warns me when a vehicle gets too close."
                />
                <div className="ai-form-meta">
                    <span>{query.length}/4000 characters</span>
                    <span>Uses real catalogue IDs</span>
                </div>
                <button className="ai-primary-button" type="submit" disabled={isSelecting || query.trim().length < 3 || !status?.readyToCall}>
                    {isSelecting ? <LoaderCircle size={16} className="ai-spin" /> : <Sparkles size={16} />}
                    {isSelecting ? 'Analyzing requirements…' : 'Analyze & select components'}
                </button>
            </form>

            {error && (
                <div className="ai-message error" role="alert">
                    <AlertTriangle size={16} />
                    <span>{error}</span>
                </div>
            )}
            {notice && (
                <div className="ai-message success" role="status">
                    <CheckCircle2 size={16} />
                    <span>{notice}</span>
                </div>
            )}

            {result?.status === 'needs_clarification' && result.clarification && (
                <section className="ai-clarification-card" aria-labelledby="ai-clarification-title">
                    <span className="ai-section-kicker">One quick question</span>
                    <h4 id="ai-clarification-title">{result.clarification.question}</h4>
                    <p>{result.clarification.reason}</p>
                    <div className="ai-clarification-options">
                        {result.clarification.options.map((option: ClarificationOption) => (
                            <button
                                className="ai-clarification-option"
                                key={option.id}
                                type="button"
                                disabled={isSelecting}
                                onClick={() => void runSelection(option.value)}
                            >
                                <strong>{option.label}</strong>
                                <span>{option.description}</span>
                            </button>
                        ))}
                    </div>
                    <p className="ai-clarification-note">Choose the outcome you want. Circuitra will determine the components from its catalogue.</p>
                </section>
            )}

            {result && result.status !== 'needs_clarification' && (
                <section className="ai-selection-results" aria-labelledby="ai-results-title">
                    <div className="ai-results-heading">
                        <div>
                            <span className="ai-section-kicker">Selection result</span>
                            <h4 id="ai-results-title">Recommended components</h4>
                        </div>
                        <span className={`ai-result-state ${result.status === 'draft' ? 'draft' : 'review'}`}>
                            {result.status === 'draft' ? 'Draft shortlist' : 'Needs review'}
                        </span>
                    </div>
                    <p className="ai-result-summary">{result.summary}</p>
                    <div className="ai-result-metrics">
                        <div><strong>{result.selectedComponents.length}</strong><span>selected</span></div>
                        <div><strong>{result.quality.retrievedCandidateCount}</strong><span>catalogue candidates</span></div>
                        <div><strong>{result.quality.rejectedUnknownIdCount}</strong><span>unknown IDs rejected</span></div>
                    </div>

                    {result.requirements?.goal && (
                        <div className="ai-requirement-box">
                            <strong>Understood requirement</strong>
                            <p>{result.requirements.goal}</p>
                        </div>
                    )}

                    <div className="ai-component-list">
                        {result.selectedComponents.map((component) => (
                            <ComponentRecommendation
                                key={component.componentId}
                                component={component}
                                added={addedIds.has(component.componentId)}
                                adding={addingId === component.componentId}
                                onAdd={(item) => void addOne(item)}
                            />
                        ))}
                    </div>

                    {supportedCount > 0 && (
                        <button type="button" className="ai-primary-button ai-add-all-button" disabled={Boolean(addingId) || supportedCount === 0} onClick={() => void addAllSupported()}>
                            {addingId ? <LoaderCircle size={16} className="ai-spin" /> : <Plus size={16} />}
                            Add supported components to canvas
                        </button>
                    )}

                    {result.missingRequirements.length > 0 && (
                        <div className="ai-notes-box warning">
                            <strong><CircleHelp size={14} /> Missing or unresolved</strong>
                            <ul>{result.missingRequirements.map((item, index) => <li key={`${index}-${item}`}>{item}</li>)}</ul>
                        </div>
                    )}
                    {result.assumptions.length > 0 && (
                        <div className="ai-notes-box">
                            <strong>Assumptions</strong>
                            <ul>{result.assumptions.map((item, index) => <li key={`${index}-${item}`}>{item}</li>)}</ul>
                        </div>
                    )}
                    {result.warnings.length > 0 && (
                        <div className="ai-notes-box warning">
                            <strong><AlertTriangle size={14} /> Review before building</strong>
                            <ul>{result.warnings.map((item, index) => <li key={`${index}-${item}`}>{item}</li>)}</ul>
                        </div>
                    )}

                    <div className="ai-agent-trace">
                        <div className="ai-trace-title"><Workflow size={15} /><strong>Agent execution trace</strong></div>
                        {result.agentTrace.map((stage, index) => (
                            <div className="ai-trace-step" key={`${stage.agent}-${index}`}>
                                <CheckCircle2 size={14} />
                                <span>{AGENT_LABELS[stage.agent] ?? stage.agent.replaceAll('_', ' ')}</span>
                                <small>{stage.type}</small>
                            </div>
                        ))}
                    </div>
                    <p className="ai-accuracy-note">
                        <AlertTriangle size={13} />
                        {result.quality.accuracyTargetStatus === 'not_yet_measured'
                            ? 'The 99% target is not yet measured. This result is a draft and does not establish electrical safety or simulation validity.'
                            : 'This is a draft shortlist; verify component variants and electrical limits before powering hardware.'}
                    </p>
                </section>
            )}

            <div className="ai-panel-footnote">
                <Workflow size={14} />
                <span>Agents analyze requirements, retrieve catalogue parts, select candidates, then validate IDs. Wiring and electrical-rule checking are separate engineering steps.</span>
            </div>
        </section>
    );
}

export default AIEngineeringPanel;
