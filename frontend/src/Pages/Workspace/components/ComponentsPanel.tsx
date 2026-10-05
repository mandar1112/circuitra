
import { Search } from 'lucide-react';
import { useState } from 'react';
import type { ComponentCategory } from '../../../types/component';
import { componentLibrary } from '../../../data/componentLibrary';

import './ComponentsPanel.css';



const categories: { id: ComponentCategory; label: string }[] = [
    { id: 'board', label: 'Boards' },
    { id: 'sensor', label: 'Sensors' },
    { id: 'actuator', label: 'Actuators' },
    { id: 'display', label: 'Displays' },
    { id: 'communication', label: 'Communication' },
    { id: 'power', label: 'Power' },
    { id: 'passive', label: 'Passive' },
    { id: 'other', label: 'Other' },
];


function ComponentsPanel() {
    const [search, setSearch] = useState('');
    const [selectedCategory, setSelectedCategory] = useState<ComponentCategory | null>(null);

    const filteredComponents = componentLibrary.filter((component) => {
        const matchesSearch = component.name.toLowerCase().includes(search.toLowerCase());

        const matchesCategory =
            selectedCategory === null ||
            component.category === selectedCategory;

        return matchesSearch && matchesCategory;
    });

    return (
        <div className="components-panel">

            <div className="components-search">
                <Search size={16} />

                <input
                    type="text"
                    placeholder="Search components..."
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                />
            </div>

            <div className="components-section">

                <div className="components-section-title">
                    Categories
                </div>

                <div className="components-categories">

                    {categories.map((category) => (
                        <button
                            key={category.id}
                            className={
                                selectedCategory === category.id
                                    ? 'active'
                                    : ''
                            }
                            onClick={() =>
                                setSelectedCategory(
                                    selectedCategory === category.id
                                        ? null
                                        : category.id
                                )
                            }
                        >
                            {category.label}
                        </button>
                    ))}

                </div>

            </div>

            <div className="components-section">

                <div className="components-section-title">
                    Component Library
                </div>

                {filteredComponents.length === 0 ? (
                    <div className="components-empty">

                        <div className="components-empty-title">
                            No components available
                        </div>

                        <p>
                            Components will appear here when the Circuitra
                            component library is connected.
                        </p>

                    </div>
                ) : (
                    <div className="components-list">

                        {filteredComponents.map((component) => (
                            <button
                                key={component.id}
                                className="component-item"
                            >
                                <span className="component-item-name">
                                    {component.name}
                                </span>

                                <span className="component-item-category">
                                    {component.category}
                                </span>
                            </button>
                        ))}

                    </div>
                )}

            </div>

        </div>
    );
}

export default ComponentsPanel;