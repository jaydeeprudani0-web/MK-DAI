import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShieldCheck, ArrowLeft, Lock } from 'lucide-react';
import { apiRequest, setToken } from '../api.js';

export default function AdminLogin({ companyName = 'MD Diamond', onLogin }) {
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('admin123');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await apiRequest('/api/auth/login', {
        method: 'POST',
        body: { username, password, portal: 'admin' },
      });
      setToken(data.token, 'admin');
      onLogin(data.user);
      navigate('/admin');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-page admin-theme">
      <div className="auth-card">
        <div className="auth-brand">
          <div className="brand-mark admin">
            <ShieldCheck size={24} />
          </div>
          <div>
            <div style={{ fontSize: 20, fontWeight: 800, letterSpacing: '-0.02em', color: '#fff' }}>
              {companyName} Admin
            </div>
            <div style={{ fontSize: 12.5, color: '#94a3b8' }}>
              Separate Owner Control Panel
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {error && <div className="error-banner">{error}</div>}
          <div className="field">
            <label>Admin Username</label>
            <input
              className="input"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="admin"
              required
              autoFocus
            />
          </div>
          <div className="field">
            <label>Admin Password</label>
            <input
              className="input"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter admin password"
              required
            />
          </div>
          <button
            type="submit"
            className="btn btn-amber btn-lg"
            disabled={loading}
            style={{ marginTop: 4 }}
          >
            <Lock size={17} />
            {loading ? 'Verifying...' : 'Sign In to Admin Panel'}
          </button>
        </form>

        <div className="auth-hint">
          <div style={{ fontWeight: 700, marginBottom: 4, color: '#fbbf24' }}>Demo Admin Credentials</div>
          <div>
            Username: <code className="mono">admin</code> &nbsp;|&nbsp; Password:{' '}
            <code className="mono">admin123</code>
          </div>
          <div style={{ marginTop: 4, fontSize: 11.5, color: '#94a3b8' }}>
            Operator accounts are blocked from accessing this portal.
          </div>
        </div>

        <div style={{ marginTop: 18, paddingTop: 14, borderTop: '1px solid #24324a', textAlign: 'center' }}>
          <Link
            to="/"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              fontSize: 12.5,
              fontWeight: 600,
              color: '#93c5fd',
            }}
          >
            <ArrowLeft size={15} />
            Back to Staff Barcode Portal
          </Link>
        </div>
      </div>
    </div>
  );
}
