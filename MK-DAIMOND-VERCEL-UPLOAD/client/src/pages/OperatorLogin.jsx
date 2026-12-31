import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Gem, ShieldCheck, ScanLine } from 'lucide-react';
import { apiRequest, setToken } from '../api.js';

export default function OperatorLogin({ companyName = 'MK Diamond', onLogin }) {
  const [username, setUsername] = useState('operator');
  const [password, setPassword] = useState('op123');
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
        body: { username, password, portal: 'operator' },
      });
      setToken(data.token, 'operator');
      onLogin(data.user);
      navigate('/');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-brand">
          <div className="brand-mark">
            <Gem size={24} />
          </div>
          <div>
            <div style={{ fontSize: 20, fontWeight: 800, letterSpacing: '-0.02em' }}>{companyName}</div>
            <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
              Staff Barcode Scan &amp; Karigar Jama Portal
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {error && <div className="error-banner">{error}</div>}
          <div className="field">
            <label>Operator Username</label>
            <input
              className="input"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Enter username"
              required
              autoFocus
            />
          </div>
          <div className="field">
            <label>Password</label>
            <input
              className="input"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              required
            />
          </div>
          <button type="submit" className="btn btn-primary btn-lg" disabled={loading} style={{ marginTop: 4 }}>
            <ScanLine size={18} />
            {loading ? 'Signing in...' : 'Open Data Entry Portal'}
          </button>
        </form>

        <div className="auth-hint">
          <div style={{ fontWeight: 700, marginBottom: 4 }}>Demo Staff Login</div>
          <div>
            Username: <code className="mono">operator</code> &nbsp;|&nbsp; Password:{' '}
            <code className="mono">op123</code>
          </div>
        </div>

        <div style={{ marginTop: 18, paddingTop: 14, borderTop: '1px solid var(--border)', textAlign: 'center' }}>
          <Link
            to="/admin/login"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              fontSize: 12.5,
              fontWeight: 600,
              color: 'var(--text-secondary)',
            }}
          >
            <ShieldCheck size={15} />
            Go to Separate Admin Panel
          </Link>
        </div>
      </div>
    </div>
  );
}
