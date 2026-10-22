import { Cable, Cpu, Info, Sparkles } from 'lucide-react';
import './AIEngineeringPanel.css';

/**
 * Frontend-only AI workspace placeholder.
 * This component intentionally performs no network requests and does not fabricate
 * selections or circuit plans. AI planning will be connected in a separate service phase.
 */
function AIEngineeringPanel() {
    return (
        <section className="ai-engineering-panel" aria-labelledby="ai-engineering-title">
            <header className="ai-panel-heading">
                <div className="ai-panel-heading-icon"><Sparkles size={19} /></div>
                <div>
                    <h3 id="ai-engineering-title">AI Engineering Assistant</h3>
                    <p>Plan IoT circuits with component-aware assistance.</p>
                </div>
            </header>

            <div className="ai-integration-status" role="status">
                <div className="ai-integration-status-icon"><Info size={18} /></div>
                <div>
                    <strong>AI service is not included in this frontend build</strong>
                    <p>This desktop frontend contains no AI API client, remote request, model credentials, or simulated AI results. The assistant will become active when its separate service is implemented.</p>
                </div>
            </div>

            <div className="ai-preview-section">
                <span className="ai-preview-label">Planned workflow</span>
                <div className="ai-preview-step">
                    <span className="ai-preview-icon"><Cpu size={17} /></span>
                    <div><strong>Select supported components</strong><p>Use Circuitra's local Wokwi component registry.</p></div>
                </div>
                <div className="ai-preview-step">
                    <span className="ai-preview-icon"><Cable size={17} /></span>
                    <div><strong>Propose pin-to-pin wiring</strong><p>Validate component and pin IDs before changes are applied to the circuit.</p></div>
                </div>
                <div className="ai-preview-step">
                    <span className="ai-preview-icon"><Sparkles size={17} /></span>
                    <div><strong>Show the planning process</strong><p>Display real service events; never invent selections or claim a circuit is validated when it is not.</p></div>
                </div>
            </div>

            <div className="ai-panel-footnote">
                <Info size={14} />
                <span>Component placement, wiring, project files, and the existing Simulation workspace remain separate from AI planning.</span>
            </div>
        </section>
    );
}

export default AIEngineeringPanel;
