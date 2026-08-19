import { useState } from 'react';
import axios from 'axios';
import { ShieldCheck, MessageSquare, ListChecks, AlertTriangle, Globe, LogOut, History as HistoryIcon } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import AgentStatus from './components/AgentStatus';
import Verdict from './components/Verdict';
import Login from './components/Login';
import History from './components/History';
import ParticleEffect from './components/ParticleEffect';
import VerificationEffect from './components/VerificationEffect';
import { API_BASE_URL, NGROK_HEADERS } from './config';
import './index.css';

/**
 * Coerces arbitrary LLM output (string or array of chunks) into a safe string.
 * @param {unknown} val
 * @returns {string}
 */
const ensureString = (val) => {
  if (Array.isArray(val)) return val.join(' ');
  return val ? String(val) : '';
};

/**
 * Top-level application. Owns auth state, the verification request lifecycle,
 * and routes between the input panel and the history view.
 */
function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(Boolean(localStorage.getItem('token')));
  const [showHistory, setShowHistory] = useState(false);
  const [username, setUsername] = useState(localStorage.getItem('username') || '');

  const [newsText, setNewsText] = useState('');
  const [urlInput, setUrlInput] = useState('');
  const [inputType, setInputType] = useState('text');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('username');
    setIsLoggedIn(false);
    setResult(null);
  };

  const handleVerify = async () => {
    const token = localStorage.getItem('token');
    if (inputType === 'text' && !newsText.trim()) {
      setError('Please paste the news text to investigate.');
      return;
    }
    if (inputType === 'url' && !urlInput.trim()) {
      setError('Please enter a valid URL to investigate.');
      return;
    }

    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const payload = {};
      if (inputType === 'text') payload.text = newsText;
      if (inputType === 'url') payload.url = urlInput;

      const response = await axios.post(`${API_BASE_URL}/api/verify`, payload, {
        headers: { Authorization: `Bearer ${token}`, ...NGROK_HEADERS },
      });

      setResult(response.data);
    } catch (err) {
      if (err.response && err.response.data && err.response.data.error) {
        setError(err.response.data.error);
      } else {
        setError('Error connecting to the verification server. Ensure the backend is running.');
      }
    } finally {
      setLoading(false);
    }
  };

  if (!isLoggedIn) {
    return (
      <div className="app-container">
        <header className="header">
          <h1>Multi Agent News Verifier</h1>
          <p>Advanced 6-agent forensic pipeline for information integrity.</p>
        </header>
        <div className="auth-container">
          <Login
            onLogin={() => {
              setIsLoggedIn(true);
              setUsername(localStorage.getItem('username'));
            }}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="app-container">
      <ParticleEffect />
      <header className="header">
        <div className="dashboard-nav">
          <div className="user-badge">
            <span>
              Welcome, <strong>{username}</strong>
            </span>
            <button className="btn-logout" onClick={handleLogout}>
              <LogOut size={16} /> Logout
            </button>
          </div>
          <button className="btn-history-toggle" onClick={() => setShowHistory(true)}>
            <HistoryIcon size={18} /> History
          </button>
        </div>
        <div className="split-title">
          <motion.span
            className="title-left"
            initial={{ opacity: 0, x: -80 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.8, ease: 'easeOut' }}
          >
            Multi Agent
          </motion.span>
          <motion.span
            className="title-right"
            initial={{ opacity: 0, x: 80 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.8, ease: 'easeOut' }}
          >
            &nbsp;News Verifier
          </motion.span>
        </div>
      </header>

      {showHistory ? (
        <History onBack={() => setShowHistory(false)} />
      ) : (
        <>
          {!result && (
            <motion.div
              className="glass-panel input-section"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
            >
              <div className="input-type-toggle">
                <button
                  className={`toggle-btn ${inputType === 'text' ? 'active' : ''}`}
                  onClick={() => setInputType('text')}
                  type="button"
                >
                  Paste Text
                </button>
                <button
                  className={`toggle-btn ${inputType === 'url' ? 'active' : ''}`}
                  onClick={() => setInputType('url')}
                  type="button"
                >
                  Enter URL
                </button>
              </div>

              {inputType === 'text' ? (
                <div className={`textarea-wrapper ${loading ? 'loading' : ''}`}>
                  <textarea
                    placeholder="Paste the suspicious news article or claim here..."
                    value={newsText}
                    onChange={(e) => setNewsText(e.target.value)}
                  />
                </div>
              ) : (
                <div className={`url-input-wrapper ${loading ? 'loading' : ''}`}>
                  <input
                    type="url"
                    placeholder="https://example-news-site.com/article"
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                  />
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'center', marginTop: '20px' }}>
                <button className="btn-verify" onClick={handleVerify} disabled={loading} type="button">
                  {loading ? (
                    <>
                      <div className="loader" />
                      <span>Researching &amp; Verifying...</span>
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="shield-icon" />
                      <span>Confirm Claims</span>
                    </>
                  )}
                </button>
              </div>
            </motion.div>
          )}

          <AnimatePresence>
            {error && (
              <motion.div
                className="error-message"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                role="alert"
              >
                {error}
              </motion.div>
            )}
          </AnimatePresence>

          {result && (
            <div className="results-grid">
              <VerificationEffect verdict={result.verdict} />

              <Verdict
                verdict={ensureString(result.verdict)}
                score={result.confidenceScore}
                summary={ensureString(result.summary)}
              />

              <div className="agents-container">
                <AgentStatus
                  title="Agent 1: Extraction"
                  role="Factual Decomposition"
                  icon={ListChecks}
                  content={ensureString(result.agents.extractor)}
                  delay={0.1}
                />
                <AgentStatus
                  title="Agent 2: Bias & Tone"
                  role="Emotional Analysis"
                  icon={MessageSquare}
                  content={ensureString(result.agents.bias)}
                  delay={0.2}
                />
                <AgentStatus
                  title="Agent 3: Fact Check"
                  role="Knowledge Reference"
                  icon={ShieldCheck}
                  content={ensureString(result.agents.fact)}
                  delay={0.3}
                />
                <AgentStatus
                  title="Agent 4: Logic"
                  role="Fallacy Detection"
                  icon={AlertTriangle}
                  content={ensureString(result.agents.fallacy)}
                  delay={0.4}
                />
                <AgentStatus
                  title="Agent 5: Source"
                  role="Credibility Evaluation"
                  icon={Globe}
                  content={ensureString(result.agents.source)}
                  delay={0.5}
                />
              </div>

              <div className="results-actions">
                <button
                  className="btn-reset"
                  type="button"
                  onClick={() => {
                    setResult(null);
                    setNewsText('');
                    setUrlInput('');
                  }}
                >
                  Verify Another News
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default App;
