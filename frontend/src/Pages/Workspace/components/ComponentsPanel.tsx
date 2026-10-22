import { useMemo, useState } from 'react';
import { Cpu, Search } from 'lucide-react';

import type { ComponentDefinition } from '../../../types/component';
import { componentLibrary } from '../../../data/componentLibrary';
import BreadboardModel from '../../../components/circuit/BreadboardModel';
import WokwiModel, { getWokwiModelSpec } from '../../../components/circuit/WokwiModel';
import type { WokwiModelMetrics } from '../../../components/circuit/WokwiModel';

import './ComponentsPanel.css';

interface ComponentsPanelProps {
    onAddComponent: (componentID: string) => void;
}

const categories = ['All Wokwi parts', 'Boards', 'Breadboards', 'Passive', 'LEDs', 'Sensors', 'Inputs & controls', 'Displays', 'Actuators', 'Communication & storage'] as const;
type CatalogCategory = typeof categories[number];
const ignorePreviewMetrics = (_metrics: WokwiModelMetrics) => undefined;
const isBreadboard = (id: string) => id === 'breadboard-half' || id === 'breadboard-full';
const isVisibleWokwiPart = (component: ComponentDefinition) => Boolean(getWokwiModelSpec(component.id)) || isBreadboard(component.id);

function getCatalogCategory(component: ComponentDefinition): Exclude<CatalogCategory, 'All Wokwi parts'> {
    const id = component.id;
    if (id.startsWith('board-')) return 'Boards';
    if (id.startsWith('breadboard-')) return 'Breadboards';
    if (['resistor', 'potentiometer'].includes(id)) return 'Passive';
    if (['led', 'rgb-led'].includes(id)) return 'LEDs';
    if (id.startsWith('sensor-')) return 'Sensors';
    if (id.startsWith('input-') || ['push-button', 'slide-switch'].includes(id)) return 'Inputs & controls';
    if (id.startsWith('display-')) return 'Displays';
    if (id.startsWith('motor-') || ['servo-micro', 'buzzer-active'].includes(id)) return 'Actuators';
    if (['storage-microsd', 'rtc-ds1307', 'input-ir-receiver'].includes(id)) return 'Communication & storage';
    return 'Communication & storage';
}

function ComponentThumbnail({ component }: { component: ComponentDefinition }) {
    const board = isBreadboard(component.id);
    return (
        <div className="component-card-icon component-artwork-tile has-native-model">
            <div className="component-native-model-preview" aria-label={`${component.name} Wokwi visual model`}>
                {board
                    ? <BreadboardModel componentId={component.id} onMetrics={ignorePreviewMetrics} preview />
                    : <WokwiModel componentId={component.id} properties={{}} onMetrics={ignorePreviewMetrics} preview />}
            </div>
        </div>
    );
}

function WokwiComponentCard({ component, onAddComponent }: { component: ComponentDefinition; onAddComponent: (componentID: string) => void }) {
    const category = isBreadboard(component.id) ? 'Circuitra breadboard' : 'Wokwi Elements';
    return (
        <button
            type="button"
            className="component-card essential-component-card"
            key={component.id}
            draggable
            onDragStart={(event) => {
                event.dataTransfer.setData('application/x-circuitra-component', component.id);
                event.dataTransfer.effectAllowed = 'copy';
                event.currentTarget.classList.add('dragging');
            }}
            onDragEnd={(event) => event.currentTarget.classList.remove('dragging')}
            onClick={() => onAddComponent(component.id)}
            title={`Click to add ${component.name}; drag onto the canvas to place it`}
        >
            <ComponentThumbnail component={component} />
            <div className="component-card-info">
                <div className="component-card-name">{component.name}</div>
                <div className="component-card-category">{getCatalogCategory(component)}</div>
                <div className="component-card-description">{component.description}</div>
                <div className="component-card-id">{category} · {component.pins.length} pins in Circuitra metadata</div>
            </div>
        </button>
    );
}

function ComponentsPanel({ onAddComponent }: ComponentsPanelProps) {
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedCategory, setSelectedCategory] = useState<CatalogCategory>('All Wokwi parts');
    const wokwiComponents = useMemo(() => componentLibrary.filter(isVisibleWokwiPart), []);
    const filteredComponents = useMemo(() => {
        const query = searchQuery.trim().toLowerCase();
        return wokwiComponents.filter((component) => {
            const matchesQuery = !query || `${component.name} ${component.description} ${component.id} ${component.category}`.toLowerCase().includes(query);
            const matchesCategory = selectedCategory === 'All Wokwi parts' || getCatalogCategory(component) === selectedCategory;
            return matchesQuery && matchesCategory;
        });
    }, [wokwiComponents, searchQuery, selectedCategory]);

    return (
        <div className="components-panel-content">
            <div className="components-panel-intro wokwi-catalog-intro">
                <div className="components-panel-intro-icon"><Cpu size={17} /></div>
                <div>
                    <strong>Wokwi Components</strong>
                    <span>Local Wokwi Elements models, with native pin coordinates where the model exposes them. Circuitra adds placement, wiring and connectivity. The built-in breadboard provides the hole grid because Wokwi Elements doesn't ship a breadboard element.</span>
                </div>
            </div>

            <div className="component-search">
                <Search size={18} />
                <input type="text" placeholder="Search Wokwi components…" value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} aria-label="Search Wokwi components" />
                {searchQuery && <button type="button" className="clear-search" onClick={() => setSearchQuery('')} title="Clear search" aria-label="Clear search">×</button>}
            </div>

            <div className="component-section essential-category-section">
                <div className="component-section-header"><div className="component-section-title">Categories</div><span className="component-count">{filteredComponents.length}</span></div>
                <div className="essential-category-list">
                    {categories.map((category) => (
                        <button type="button" key={category} className={`essential-category-chip ${selectedCategory === category ? 'active' : ''}`} onClick={() => setSelectedCategory(category)}>{category}</button>
                    ))}
                </div>
            </div>

            <div className="component-section">
                <div className="component-section-header"><div className="component-section-title">{selectedCategory}</div><span className="component-count">{filteredComponents.length}</span></div>
                {filteredComponents.length === 0 ? (
                    <div className="component-empty"><div className="component-empty-icon"><Search size={20} /></div><strong>No Wokwi components found</strong><p>Try another search or category. Only parts with a native Wokwi visual model are listed.</p></div>
                ) : <div className="component-list">{filteredComponents.map((component) => <WokwiComponentCard key={component.id} component={component} onAddComponent={onAddComponent} />)}</div>}
            </div>

            <div className="wokwi-catalog-footnote">{filteredComponents.length} of {wokwiComponents.length} available Wokwi-based parts shown. Parts without an exact native model are intentionally hidden instead of using invented visuals. Previously saved unsupported parts remain inactive and are not part of this library.</div>
        </div>
    );
}

export default ComponentsPanel;
