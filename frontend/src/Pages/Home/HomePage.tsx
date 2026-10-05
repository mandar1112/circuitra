
import { Code2, Play, Sparkles, Zap } from 'lucide-react';
import './HomePage.css';


interface HomePageProps {
  onNewProject: () => void;
  onOpenProject: () => void;
}


function HomePage({ onNewProject, onOpenProject }: HomePageProps) {
  return (
    <div className="home-page">

        <header className="home-header">

            <div className="brand">

                <div className="brand-icon">C</div>
                
                <span>Circuitra</span>

            </div>

            <div className="header-actions">
            
                <button className="header-button">Projects</button>
            
                <button className="header-button">Documentation</button>
            
            </div>

        </header>


        <main className="home-content">

            <section className="hero-section">
                
                <div className="hero-badge">AI-Powered IoT Engineering</div>

                <h1>
                    Build, Simulate and Deploy
                    <br />
                    <span>Smarter IoT systems.</span>
                </h1>

                <p>
                    Design circuits, write code, simulate hardware,
                    and build intelligent IoT systems from one desktop application.
                </p>

                <div className="hero-actions">
                    <button className="primary-button" onClick={onNewProject}>+ New Project</button>

                    <button className="secondary-button" onClick={onOpenProject}>Open Project</button>

                </div>

            </section>

            <section className="feature-grid">
            
                <div className="feature-card">
            
                    <div className="feature-icon"><Zap /></div>

                    <h3>Circuit Design</h3>

                    <p>
                    Build and connect IoT components on an interactive circuit canvas.
                    </p>

                </div>

                <div className="feature-card">
                    
                    <div className="feature-icon"><Code2 /></div>

                    <h3>Embedded Code</h3>

                    <p>
                    Write and manage Arduino and embedded C/C++ code in one workspace.
                    </p>
                    
                </div>

                <div className="feature-card">
                    
                    <div className="feature-icon"><Play /></div>

                    <h3>Simulation</h3>

                    <p>
                    Test your circuit and firmware before connecting physical hardware.
                    </p>

                </div>

                <div className="feature-card">
                    
                    <div className="feature-icon"><Sparkles /></div>

                    <h3>AI Engineering</h3>

                    <p>
                    Use AI to understand, design, debug and improve your IoT projects.
                    </p>

                </div>

            </section>
 
        </main>


        <footer className="home-footer">

            <span>Circuitra</span>

            <span>AI-Powered IoT Engineering Platform</span>

            <span>v0.1.0</span>

        </footer>
    </div>
  );
}

export default HomePage;