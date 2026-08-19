import { useEffect, useState } from 'react';
import axios from 'axios';
import { motion, AnimatePresence } from 'framer-motion';
import { Trash2, ChevronLeft, AlertCircle } from 'lucide-react';
import { API_BASE_URL, NGROK_HEADERS } from '../config';

/** Safely coerce arbitrary nested agent data into display strings. */
const ensureString = (val) => {
  if (Array.isArray(val)) return val.join(' ');
  return val ? String(val) : '';
};

/** Safely parse the persisted agents JSON column (returns {} on any failure). */
const parseAgents = (raw) => {
  if (!raw) return {};
  if (typeof raw === 'object') return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
};

/**
 * @param {{onBack: () => void}} props
 */
export default function History({ onBack }) {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchHistory = async () => {
      try {
        setLoading(true);
        setError(null);
        const token = localStorage.getItem('token');
        if (!token) {
          setError('No authentication token found. Please log in again.');
          setLoading(false);
          return;
        }

        const response = await axios.get(`${API_BASE_URL}/api/history`, {
          headers: { Authorization: `Bearer ${token}`, ...NGROK_HEADERS },
        });

        if (Array.isArray(response.data)) {
          setHistory(response.data);
        } else {
          setError('Received invalid data format from server.');
        }
      } catch (err) {
        setError(err.response?.data?.error || 'Failed to connect to the history server.');
      } finally {
        setLoading(false);
      }
    };
    fetchHistory();
  }, []);

  const handleDeleteItem = async (id, e) => {
    e.stopPropagation();
    if (!window.confirm('Are you sure you want to delete this verification record?')) return;

    try {
      const token = localStorage.getItem('token');
      await axios.delete(`${API_BASE_URL}/api/history/${id}`, {
        headers: { Authorization: `Bearer ${token}`, ...NGROK_HEADERS },
      });
      setHistory((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      window.alert('Failed to delete record: ' + (err.response?.data?.error || err.message));
    }
  };

  const handleClearAll = async () => {
    if (
      !window.confirm(
        'Are you sure you want to PERMANENTLY clear all verification history? This cannot be undone.',
      )
    )
      return;

    try {
      const token = localStorage.getItem('token');
      await axios.delete(`${API_BASE_URL}/api/history`, {
        headers: { Authorization: `Bearer ${token}`, ...NGROK_HEADERS },
      });
      setHistory([]);
    } catch (err) {
      window.alert('Failed to clear history: ' + (err.response?.data?.error || err.message));
    }
  };

  return (
    <motion.div
      className="glass-panel history-view"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
    >
      <div className="history-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
          <button
            onClick={onBack}
            className="btn-back"
            style={{ padding: '8px', display: 'flex', alignItems: 'center' }}
            type="button"
          >
            <ChevronLeft size={20} />
          </button>
          <h2 style={{ margin: 0 }}>Verification History</h2>
        </div>

        {history.length > 0 && (
          <button onClick={handleClearAll} className="btn-clear-all" type="button">
            <Trash2 size={16} /> Clear All
          </button>
        )}
      </div>

      <div className="history-list-scroll-container">
        <div className="history-list">
          {loading ? (
            <div className="history-status">
              <div className="loader" />
              <p>Retrieving your verification history...</p>
            </div>
          ) : error ? (
            <div className="history-status error">
              <AlertCircle size={40} style={{ marginBottom: '10px', opacity: 0.5 }} />
              <p>{error}</p>
              <button onClick={() => window.location.reload()} className="btn-retry" type="button">
                Retry
              </button>
            </div>
          ) : history.length === 0 ? (
            <div className="history-status">
              <p>No verifications found in your history yet.</p>
            </div>
          ) : (
            <AnimatePresence mode="popLayout">
              {history.map((item) => {
                const score = item.score || 0;
                const verdict = item.verdict || 'Unverified';
                const verdictLower = verdict.toLowerCase();
                const scoreColor = score >= 80 ? '#4ade80' : score >= 60 ? '#fbbf24' : '#f87171';
                const agents = parseAgents(item.agents_json);

                return (
                  <motion.div
                    key={item.id}
                    className="history-item-container"
                    layout
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 50, scale: 0.95 }}
                    transition={{ duration: 0.2 }}
                  >
                    <div className="history-item">
                      <div className="history-item-top">
                        <span className={`history-verdict verdict-${verdictLower}`}>
                          {verdict === 'Real'
                            ? 'News is true 🤩'
                            : verdict === 'Fake'
                              ? 'News is false ❌'
                              : verdict}
                        </span>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                          <span className="history-date">
                            {item.timestamp ? new Date(item.timestamp).toLocaleDateString() : 'Unknown Date'}
                          </span>
                          <button
                            className="btn-delete-item"
                            onClick={(e) => handleDeleteItem(item.id, e)}
                            title="Delete this record"
                            type="button"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                      <p className="history-snippet">
                        {(item.content || 'Empty content').substring(0, 120)}
                        {item.content && item.content.length > 120 ? '...' : ''}
                      </p>
                      <div className="history-progress-bg">
                        <div
                          className="history-progress-fill"
                          style={{ width: `${score}%`, backgroundColor: scoreColor }}
                        />
                      </div>
                      <div style={{ color: scoreColor, fontSize: '0.85rem', fontWeight: 'bold', marginTop: '8px' }}>
                        {score}% Confidence
                      </div>

                      <div className="history-hover-details">
                        <div className="hover-details-title">Agent Findings:</div>
                        {Object.keys(agents).length > 0 ? (
                          <div className="agent-info-grid">
                            <div className="agent-info-chip">
                              <strong>Extractor:</strong> {ensureString(agents.extractor).substring(0, 150)}...
                            </div>
                            <div className="agent-info-chip">
                              <strong>Bias:</strong> {ensureString(agents.bias).substring(0, 150)}...
                            </div>
                            <div className="agent-info-chip">
                              <strong>Fact:</strong> {ensureString(agents.fact).substring(0, 150)}...
                            </div>
                            <div className="agent-info-chip">
                              <strong>Fallacy:</strong> {ensureString(agents.fallacy).substring(0, 150)}...
                            </div>
                            <div className="agent-info-chip">
                              <strong>Source:</strong> {ensureString(agents.source).substring(0, 150)}...
                            </div>
                          </div>
                        ) : (
                          <div className="no-data">Agent data unavailable for older history.</div>
                        )}
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          )}
        </div>
      </div>
    </motion.div>
  );
}
