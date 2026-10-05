
import './CircuitCanvas.css';



function CircuitCanvas() {
  return (
    <div className='circuit-canvas'>

        <div className='canvas-grid' />

        <div className='canvas-empty-state'>

          <div className='canvas-empty-icon'>+</div>

          <h2>Start Designing your circuit</h2>

          <p>
            Open Components and drag a component onto the canvas.
          </p>

        </div>

        <div className='canvas-controls'>
          
          <button>-</button>

          <span>100%</span>

          <button>+</button>

        </div>

    </div>
  );
}


export default CircuitCanvas;