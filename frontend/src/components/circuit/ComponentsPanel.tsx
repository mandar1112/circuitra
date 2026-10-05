
import { Search, X } from 'lucide-react';
import './ComponentsPanel.css';


interface ComponentsPanelProps {
  onClose: () => void;
}



function ComponentsPanel({ onClose }: ComponentsPanelProps) {
  return (
    <aside className="components-panel">

      <div className="components-header">

        <div>
          <h2>Components</h2>
          <span>Build your circuit</span>
        </div>

        <button className="components-close" onClick={onClose} title="Close Components">
          <X size={18} />
        </button>

      </div>

      <div className="components-search">

        <Search size={16} />

        <input type="text" placeholder="Search components..."/>

      </div>

      <div className="components-content">

        <section className="component-category">

          <h3>Boards</h3>

          <div className="component-list">

            <button className="component-item">
              <span className="component-symbol">▣</span>
              <span>Development Board</span>
            </button>

          </div>

        </section>

        <section className="component-category">

          <h3>Sensors</h3>

          <div className="component-list">

            <button className="component-item">
              <span className="component-symbol">◉</span>
              <span>Sensor</span>
            </button>

          </div>

        </section>

        <section className="component-category">

          <h3>Passive</h3>

          <div className="component-list">

            <button className="component-item">
              <span className="component-symbol">R</span>
              <span>Resistor</span>
            </button>

            <button className="component-item">
              <span className="component-symbol">C</span>
              <span>Capacitor</span>
            </button>

          </div>

        </section>

        <section className="component-category">

          <h3>Actuators</h3>

          <div className="component-list">

            <button className="component-item">
              <span className="component-symbol">●</span>
              <span>LED</span>
            </button>

            <button className="component-item">
              <span className="component-symbol">↻</span>
              <span>Motor</span>
            </button>

          </div>

        </section>

      </div>

    </aside>
  );
}


export default ComponentsPanel;