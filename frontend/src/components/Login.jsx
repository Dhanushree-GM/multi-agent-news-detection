import { useState } from 'react';
import axios from 'axios';
import { motion } from 'framer-motion';
import { API_BASE_URL, NGROK_HEADERS } from '../config';

/**
 * Combined login / signup card. Calls the backend `/api/login` or `/api/signup`
 * depending on mode and forwards the resulting JWT into localStorage on success.
 * @param {{onLogin: () => void}} props
 */
export default function Login({ onLogin }) {
  const [isLogin, setIsLogin] = useState(true);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const endpoint = isLogin ? '/api/login' : '/api/signup';
    try {
      const response = await axios.post(
        `${API_BASE_URL}${endpoint}`,
        { username, password },
        { headers: NGROK_HEADERS },
      );
      if (isLogin) {
        localStorage.setItem('token', response.data.token);
        localStorage.setItem('username', response.data.username);
        onLogin();
      } else {
        setIsLogin(true);
        setError('Account created! Please log in.');
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Connection error.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div
      className="glass-panel auth-card"
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
    >
      <h2>{isLogin ? 'Login' : 'Sign Up'}</h2>
      <p className="auth-subtitle">Welcome to the Advanced News Verifier</p>

      <form onSubmit={handleSubmit}>
        <div className="input-group">
          <label htmlFor="auth-username">Username</label>
          <input
            id="auth-username"
            type="text"
            required
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            autoComplete="username"
          />
        </div>
        <div className="input-group">
          <label htmlFor="auth-password">Password</label>
          <input
            id="auth-password"
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={isLogin ? 'current-password' : 'new-password'}
          />
        </div>

        {error && (
          <div className="auth-error" role="alert">
            {error}
          </div>
        )}

        <button type="submit" className="btn-auth" disabled={loading}>
          {loading ? 'Please wait...' : isLogin ? 'Login' : 'Create Account'}
        </button>
      </form>

      <p className="auth-toggle">
        {isLogin ? "Don't have an account?" : 'Already have an account?'}{' '}
        <span
          onClick={() => setIsLogin(!isLogin)}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && setIsLogin(!isLogin)}
        >
          {isLogin ? 'Sign Up' : 'Login'}
        </span>
      </p>
    </motion.div>
  );
}
