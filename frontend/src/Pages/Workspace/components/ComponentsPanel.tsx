import { useMemo, useState } from 'react';
import { Cpu, Search } from 'lucide-react';

import type { ComponentDefinition } from '../../../types/component';
import { componentLibrary } from '../../../data/componentLibrary';
import BreadboardModel from '../../../components/circuit/BreadboardModel';
import WokwiModel, { hasComponentModel } from '../../../components/circuit/WokwiModel';
import Custom2DModel, { isCustom2DModel } from '../../../components/circuit/Custom2DModels';

import './ComponentsPanel.css';

interface ComponentsPanelProps {
    onAddComponent: (componentID: string) => void;
}

const categories = [
    'All Components',
    'Boards',
    'Breadboards',
    'Power & Batteries',
    'Passive',
    'ICs & Transistors',
    'LEDs & Displays',
    'Sensors',
    'Inputs & Controls',
    'Motors & Actuators',
    'Communication',
] as const;

type CatalogCategory = typeof categories[number];
const ignorePreviewMetrics = () => undefined;
const isBreadboard = (id: string) => id === 'breadboard-half' || id === 'breadboard-full';
const isVisiblePart = (component: ComponentDefinition) => hasComponentModel(component.id);

function getCatalogCategory(component: ComponentDefinition): Exclude<CatalogCategory, 'All Components'> {
    const id = component.id;
    if (id.startsWith('board-')) return 'Boards';
    if (id.startsWith('breadboard-')) return 'Breadboards';
    if (id.startsWith('battery-') || id === 'power-regulator-7805') return 'Power & Batteries';
    if (['transistor-npn', 'mosfet-n-channel', 'ic-555', 'ic-op-amp'].includes(id)) return 'ICs & Transistors';
    if (['resistor', 'potentiometer', 'slide-potentiometer', 'electrolytic-capacitor', 'ceramic-capacitor', 'capacitor', 'diode-rectifier'].includes(id)) return 'Passive';
    if (id.startsWith('display-') || ['led', 'rgb-led'].includes(id)) return 'LEDs & Displays';
    if (id.startsWith('sensor-') || ['ldr-photoresistor', 'thermistor-ntc'].includes(id)) return 'Sensors';
    if (id.startsWith('input-') || ['push-button', 'pushbutton-6mm', 'slide-switch'].includes(id)) return 'Inputs & Controls';
    if (id.startsWith('motor-') || ['servo-micro', 'buzzer-active', 'relay-module'].includes(id)) return 'Motors & Actuators';
    if (['storage-microsd', 'rtc-ds1307', 'input-ir-receiver', 'input-ir-remote', 'connector-4pin'].includes(id)) return 'Communication';
    return 'Passive';
}

function ComponentThumbnail({ component }: { component: ComponentDefinition }) {
    const board = isBreadboard(component.id);
    const custom = isCustom2DModel(component.id);
    return (
        <div className="component-card-icon component-artwork-tile has-native-model">
            <div className="component-native-model-preview" aria-label={`${component.name} 2D model`}>
                {board ? (
                    <BreadboardModel componentId={component.id} onMetrics={ignorePreviewMetrics} preview />
                ) : custom ? (
                    <Custom2DModel componentId={component.id} properties={{}} onMetrics={ignorePreviewMetrics} preview />
                ) : (
                    <WokwiModel componentId={component.id} properties={{}} onMetrics={ignorePreviewMetrics} preview />
                )}
            </div>
        </div>
    );
}

function WokwiComponentCard({ component, onAddComponent }: { component: ComponentDefinition; onAddComponent: (componentID: string) => void }) {
    const modelSource = isBreadboard(component.id)
        ? 'Solderless Breadboard'
        : isCustom2DModel(component.id)
            ? 'Open Source 2D Model'
            : 'Wokwi 2D Element';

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
                <div className="component-card-id">{modelSource} · {component.pins.length} connectable pins</div>
            </div>
        </button>
    );
}

function ComponentsPanel({ onAddComponent }: ComponentsPanelProps) {
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedCategory, setSelectedCategory] = useState<CatalogCategory>('All Components');
    const availableComponents = useMemo(() => componentLibrary.filter(isVisiblePart), []);
    const filteredComponents = useMemo(() => {
        const query = searchQuery.trim().toLowerCase();
        return availableComponents.filter((component) => {
            const matchesQuery = !query || `${component.name} ${component.description} ${component.id} ${component.category}`.toLowerCase().includes(query);
            const matchesCategory = selectedCategory === 'All Components' || getCatalogCategory(component) === selectedCategory;
            return matchesQuery && matchesCategory;
        });
    }, [availableComponents, searchQuery, selectedCategory]);

    return (
        <div className="components-panel-content">
            <div className="components-panel-intro wokwi-catalog-intro">
                <div className="components-panel-intro-icon"><Cpu size={17} /></div>
                <div>
                    <strong>Component Library</strong>
                    <span>Real 2D hardware models with native pins, direct interactivity, and breadboard contact snapping. Select or drag components directly onto the canvas.</span>
                </div>
            </div>

            <div className="component-search">
                <Search size={18} />
                <input
                    type="text"
                    placeholder="Search components, pins, sensors, ICs…"
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                    aria-label="Search components"
                />
                {searchQuery && <button type="button" className="clear-search" onClick={() => setSearchQuery('')} title="Clear search" aria-label="Clear search">×</button>}
            </div>

            <div className="component-section essential-category-section">
                <div className="component-section-header">
                    <div className="component-section-title">Categories</div>
                    <span className="component-count">{filteredComponents.length}</span>
                </div>
                <div className="essential-category-list">
                    {categories.map((category) => (
                        <button
                            type="button"
                            key={category}
                            className={`essential-category-chip ${selectedCategory === category ? 'active' : ''}`}
                            onClick={() => setSelectedCategory(category)}
                        >
                            {category}
                        </button>
                    ))}
                </div>
            </div>

            <div className="component-section">
                <div className="component-section-header">
                    <div className="component-section-title">{selectedCategory}</div>
                    <span className="component-count">{filteredComponents.length}</span>
                </div>
                {filteredComponents.length === 0 ? (
                    <div className="component-empty">
                        <div className="component-empty-icon"><Search size={20} /></div>
                        <strong>No components found</strong>
                        <p>Try another search or select "All Components".</p>
                    </div>
                ) : (
                    <div className="component-list">
                        {filteredComponents.map((component) => (
                            <WokwiComponentCard key={component.id} component={component} onAddComponent={onAddComponent} />
                        ))}
                    </div>
                )}
            </div>

            <div className="wokwi-catalog-footnote">
                Showing {filteredComponents.length} of {availableComponents.length} interactive 2D components. All parts feature physical pin markers and live breadboard snapping.
            </div>
        </div>
    );
}

export default ComponentsPanel;
