import { useMemo, useState } from 'react';
import { Cpu, Search } from 'lucide-react';
import { componentLibrary } from '../../../data/componentLibrary';

import './ComponentsPanel.css';


interface ComponentsPanelProps {
    onAddComponent: (componentID: string) => void;
}


const categories = [
    'Boards',
    'Sensors',
    'Actuators',
    'Displays',
    'Communication',
    'Power',
    'Passive',
    'Other',
];



function ComponentsPanel({ onAddComponent }: ComponentsPanelProps) {

    const [searchQuery, setSearchQuery] = useState('');
    const [selectedCategory, setSelectedCategory] = useState<string | null>(null);


    const filteredComponents = useMemo(() => {

        return componentLibrary.filter((component) => {

            const matchesSearch =
                component.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                component.description?.toLowerCase().includes(searchQuery.toLowerCase());


            const matchesCategory =
                !selectedCategory ||
                component.category.toLowerCase() === selectedCategory.toLowerCase();


            return matchesSearch && matchesCategory;

        });

    }, [searchQuery, selectedCategory]);


    return (
        <div className="components-panel-content">

            <div className="component-search">

                <Search size={18} />

                <input
                    type="text"
                    placeholder="Search components..."
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                />

                {searchQuery && (

                    <button
                        className="clear-search"
                        onClick={() => setSearchQuery('')}
                        title="Clear search"
                    >
                        ×
                    </button>

                )}

            </div>


            <div className="component-section">

                <div className="component-section-title">
                    Categories
                </div>


                <div className="component-categories">

                    {categories.map((category) => (

                        <button
                            key={category}
                            className={`category-button ${selectedCategory === category ? 'active' : ''}`}
                            onClick={() =>
                                setSelectedCategory(
                                    selectedCategory === category ? null : category
                                )
                            }
                        >
                            {category}
                        </button>

                    ))}

                </div>

            </div>


            <div className="component-section">

                <div className="component-section-header">

                    <div className="component-section-title">
                        Component Library
                    </div>

                    <span className="component-count">
                        {filteredComponents.length}
                    </span>

                </div>


                <div className="component-list">

                    {filteredComponents.length === 0 ? (

                        <div className="component-empty">

                            <div className="component-empty-icon">
                                <Search size={20} />
                            </div>

                            <strong>
                                No components found
                            </strong>

                            <p>
                                Try a different search or category.
                            </p>

                        </div>

                    ) : (

                        filteredComponents.map((component) => (

                            <button
                                className="component-card"
                                key={component.id}
                                onClick={() => onAddComponent(component.id)}
                            >

                                <div className="component-card-icon">
                                    <Cpu size={20} />
                                </div>


                                <div className="component-card-info">

                                    <div className="component-card-name">
                                        {component.name}
                                    </div>

                                    <div className="component-card-category">
                                        {component.category}
                                    </div>

                                    <div className="component-card-description">
                                        {component.description}
                                    </div>

                                </div>

                            </button>

                        ))

                    )}

                </div>

            </div>

        </div>
    );

}


export default ComponentsPanel;