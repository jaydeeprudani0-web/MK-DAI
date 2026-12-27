import React, { useEffect, useState, useCallback } from 'react';
import { Save, Download, RotateCcw, UserPlus, Trash2, IndianRupee } from 'lucide-react';
import { apiRequest, getToken, DEFAULT_MAJURI_SLABS } from '../api.js';

export default function AdminSettings({ onSettingsChanged, addToast }) {
  const [settings, setSettings] = useState({
    companyName: 'MD Diamond',
    companyTagline: '',
    barcodePrefix: 'MDD',
    defaultCity: 'Surat',
    allowOperatorCreatePacket: true,
    majuriSlabs: DEFAULT_MAJURI_SLABS,
  });
  const [users, setUsers] = useState([]);
  const [newUser, setNewUser] = useState({ name: '', username: '', password: '', role: 'operator' });

  const load = useCallback(async () => {
    try {
      const [sRes, uRes] = await Promise.all([
        apiRequest('/api/admin/settings', { portal: 'admin' }),
        apiRequest('/api/admin/users', { portal: 'admin' }),
      ]);
      setSettings({
        ...sRes.settings,
        majuriSlabs:
          Array.isArray(sRes.settings?.majuriSlabs) && sRes.settings.majuriSlabs.length > 0
            ? sRes.settings.majuriSlabs
            : DEFAULT_MAJURI_SLABS,
      });
      setUsers(uRes.users || []);
    } catch (err) {
      addToast(err.message, 'error');
    }
  }, [addToast]);

  useEffect(() => {
    load();
  }, [load]);

  async function saveSettings(e) {
    e.preventDefault();
    try {
      const res = await apiRequest('/api/admin/settings', {
        method: 'PUT',
        body: settings,
        portal: 'admin',
      });
      setSettings(res.settings);
      onSettingsChanged(res.settings);
      addToast('Company settings saved.', 'success');
    } catch (err) {
      addToast(err.message, 'error');
    }
  }

  async function handleCreateUser(e) {
    e.preventDefault();
    try {
      await apiRequest('/api/admin/users', { method: 'POST', body: newUser, portal: 'admin' });
      addToast(`Created user "${newUser.username}"`, 'success');
      setNewUser({ name: '', username: '', password: '', role: 'operator' });
      load();
    } catch (err) {
      addToast(err.message, 'error');
    }
  }

  async function toggleUserActive(u) {
    try {
      await apiRequest(`/api/admin/users/${u.id}`, {
        method: 'PATCH',
        body: { active: !u.active },
        portal: 'admin',
      });
      addToast(`${u.username} ${u.active ? 'disabled' : 'enabled'}`, 'success');
      load();
    } catch (err) {
      addToast(err.message, 'error');
    }
  }

  async function deleteUser(u) {
    if (!window.confirm(`Delete account "${u.username}"?`)) return;
    try {
      await apiRequest(`/api/admin/users/${u.id}`, { method: 'DELETE', portal: 'admin' });
      addToast(`Deleted ${u.username}`, 'success');
      load();
    } catch (err) {
      addToast(err.message, 'error');
    }
  }

  async function downloadBackup() {
    try {
      const res = await fetch('/api/admin/backup', {
        headers: { Authorization: `Bearer ${getToken('admin')}` },
      });
      if (!res.ok) throw new Error('Backup failed.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `md-diamond-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      addToast('Database backup downloaded.', 'success');
    } catch (err) {
      addToast(err.message, 'error');
    }
  }

  async function handleResetDemo() {
    if (!window.confirm('Reset ALL data back to initial demo sample records?')) return;
    try {
      await apiRequest('/api/admin/reset-demo', { method: 'POST', portal: 'admin' });
      addToast('Demo data restored.', 'success');
      load();
    } catch (err) {
      addToast(err.message, 'error');
    }
  }

  return (
    <>
      <div className="admin-topbar">
        <div>
          <h1 style={{ margin: 0, fontSize: 19, fontWeight: 800 }}>Users, Settings &amp; Backup</h1>
          <p style={{ margin: 0, fontSize: 12.5, color: 'var(--text-muted)' }}>
            Manage staff operator accounts, barcode prefix, and download full backups.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button className="btn btn-outline btn-sm" onClick={downloadBackup}>
            <Download size={14} />
            Backup JSON
          </button>
          <button className="btn btn-danger btn-sm" onClick={handleResetDemo}>
            <RotateCcw size={14} />
            Reset Demo
          </button>
        </div>
      </div>

      <div className="admin-page">
        <div className="op-grid" style={{ gridTemplateColumns: '1fr 1.15fr' }}>
          {/* Company Settings */}
          <div className="card">
            <div className="card-header">
              <h2 className="card-title">Company &amp; Barcode Settings</h2>
            </div>
            <form onSubmit={saveSettings} className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="field">
                <label>Company Name</label>
                <input
                  className="input"
                  value={settings.companyName}
                  onChange={(e) => setSettings({ ...settings, companyName: e.target.value })}
                />
              </div>
              <div className="form-grid-2">
                <div className="field">
                  <label>Barcode Prefix</label>
                  <input
                    className="input mono"
                    value={settings.barcodePrefix}
                    onChange={(e) => setSettings({ ...settings, barcodePrefix: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>City</label>
                  <input
                    className="input"
                    value={settings.defaultCity || ''}
                    onChange={(e) => setSettings({ ...settings, defaultCity: e.target.value })}
                  />
                </div>
              </div>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 600 }}>
                <input
                  type="checkbox"
                  checked={Boolean(settings.allowOperatorCreatePacket)}
                  onChange={(e) =>
                    setSettings({ ...settings, allowOperatorCreatePacket: e.target.checked })
                  }
                />
                Allow Staff Operators to create new diamond packets
              </label>
              <button type="submit" className="btn btn-primary">
                <Save size={15} />
                Save Settings
              </button>
            </form>
          </div>

          {/* Add User */}
          <div className="card">
            <div className="card-header">
              <h2 className="card-title">Create Staff / Admin Account</h2>
            </div>
            <form onSubmit={handleCreateUser} className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="form-grid-2">
                <div className="field">
                  <label>Full Name *</label>
                  <input
                    className="input"
                    required
                    placeholder="e.g. Alpeshbhai"
                    value={newUser.name}
                    onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>Username *</label>
                  <input
                    className="input mono"
                    required
                    placeholder="e.g. alpesh"
                    value={newUser.username}
                    onChange={(e) => setNewUser({ ...newUser, username: e.target.value })}
                  />
                </div>
              </div>
              <div className="form-grid-2">
                <div className="field">
                  <label>Password *</label>
                  <input
                    className="input"
                    type="password"
                    required
                    minLength={4}
                    placeholder="Min 4 chars"
                    value={newUser.password}
                    onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>Role</label>
                  <select
                    className="select"
                    value={newUser.role}
                    onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}
                  >
                    <option value="operator">Operator (Staff Portal only)</option>
                    <option value="admin">Admin (Full Access)</option>
                  </select>
                </div>
              </div>
              <button type="submit" className="btn btn-emerald">
                <UserPlus size={15} />
                Create Account
              </button>
            </form>
          </div>
        </div>

        {/* Carat-Wise Majuri Rate Slabs */}
        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">
                <IndianRupee size={17} color="#059669" />
                Karigar Majuri Rate Slabs (Kachu Vajan &rarr; ₹/Carat)
              </h2>
              <p className="card-subtitle">
                Customize carat ranges and Indian Rupee rates used by the Dashboard Calculator, Add Packet form, and Return Jama slips.
              </p>
            </div>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={saveSettings}
            >
              <Save size={14} />
              Save Slabs
            </button>
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Min Carat (ct)</th>
                  <th>Max Carat (blank = &amp; Up)</th>
                  <th>Rate / Carat (₹ INR)</th>
                </tr>
              </thead>
              <tbody>
                {(settings.majuriSlabs || DEFAULT_MAJURI_SLABS).map((slab, idx) => (
                  <tr key={slab.id || idx}>
                    <td>
                      <input
                        className="input mono"
                        type="number"
                        step="0.01"
                        style={{ maxWidth: 160 }}
                        value={slab.minCarat}
                        onChange={(e) => {
                          const next = (settings.majuriSlabs || DEFAULT_MAJURI_SLABS).slice();
                          next[idx] = { ...next[idx], minCarat: e.target.value };
                          setSettings({ ...settings, majuriSlabs: next });
                        }}
                      />
                    </td>
                    <td>
                      <input
                        className="input mono"
                        type="number"
                        step="0.01"
                        placeholder="No limit (& Up)"
                        style={{ maxWidth: 180 }}
                        value={slab.maxCarat ?? ''}
                        onChange={(e) => {
                          const next = (settings.majuriSlabs || DEFAULT_MAJURI_SLABS).slice();
                          next[idx] = {
                            ...next[idx],
                            maxCarat: e.target.value === '' ? null : e.target.value,
                          };
                          setSettings({ ...settings, majuriSlabs: next });
                        }}
                      />
                    </td>
                    <td>
                      <input
                        className="input mono"
                        type="number"
                        step="1"
                        style={{ maxWidth: 180, fontWeight: 700, color: '#047857' }}
                        value={slab.ratePerCarat}
                        onChange={(e) => {
                          const next = (settings.majuriSlabs || DEFAULT_MAJURI_SLABS).slice();
                          next[idx] = { ...next[idx], ratePerCarat: e.target.value };
                          setSettings({ ...settings, majuriSlabs: next });
                        }}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Users List */}
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">System Accounts</h2>
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Username</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td style={{ fontWeight: 700 }}>{u.name}</td>
                    <td className="mono">{u.username}</td>
                    <td>
                      <span className={`badge ${u.role === 'admin' ? 'badge-karigar' : 'badge-stock'}`}>
                        {u.role.toUpperCase()}
                      </span>
                    </td>
                    <td>
                      <span className={`badge ${u.active ? 'badge-completed' : 'badge-inactive'}`}>
                        {u.active ? 'Active' : 'Disabled'}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6 }}>
                        <button className="btn btn-outline btn-sm" onClick={() => toggleUserActive(u)}>
                          {u.active ? 'Disable' : 'Enable'}
                        </button>
                        <button className="icon-btn danger" onClick={() => deleteUser(u)}>
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </>
  );
}
