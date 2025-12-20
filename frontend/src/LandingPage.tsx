import { useState } from 'react';
import './LandingPage.css';

export function LandingPage() {
    const [repoUrl, setRepoUrl] = useState("");
    const [showMessage, setShowMessage] = useState(false);

    const handleDeploy = () => {
        if (!repoUrl.trim()) return;
        setShowMessage(true);
    };

    return (
        <div className="landing-container">
            <div className="landing-content">
                <div className="logo-area">
                    CloudShipX
                </div>

                <h1 className="hero-title">
                    Develop. Preview. Ship.
                </h1>

                <p className="hero-subtitle">
                    CloudShipX is the platform for frontend developers, providing the speed and reliability innovators need to create at the moment of inspiration.
                </p>

                <div className="deploy-card">
                    <div className="input-group">
                        <input
                            type="text"
                            className="repo-input"
                            placeholder="github.com/username/repo"
                            value={repoUrl}
                            onChange={(e) => setRepoUrl(e.target.value)}
                        />
                        <button className="deploy-btn" onClick={handleDeploy}>
                            Deploy
                        </button>
                    </div>

                    {showMessage && (
                        <div className="error-message">
                            ⚠️ Project deployment is unavailable as the AWS S3 free tier bucket has been deleted.
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
