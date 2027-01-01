import React, { useEffect, useState, useCallback } from 'react';
import { Save, RotateCcw, UserPlus, Trash2, IndianRupee, Plus, X, Store, Scissors } from 'lucide-react';
import { apiRequest, DEFAULT_MAJURI_SLABS, DIAMOND_SHAPES } from '../api.js';

export default function AdminSettings({ onSettingsChanged, onVeparisChanged, onShapesChanged, addToast }) {
  const [settings, setSettings] = useState({
    companyName: 'MK Diamond',
    companyPhone: '9033718186',
    companyTagline: '',
    barcodePrefix: '',
    defaultCity: 'Surat',
    allowOperatorCreatePacket: true,
    majuriSlabs: DEFAULT_MAJURI_SLABS,
  });
  const [veparis, setVeparis] = useState([]);
  const [selectedVepariId, setSelectedVepariId] = useState('');
  const [editingSlabs, setEditingSlabs] = useState(DEFAULT_MAJURI_SLABS);

  const [showAddVepari, setShowAddVepari] = useState(false);
  const [newVepari, setNewVepari] = useState({ name: '', phone: '', city: 'Surat', notes: '' });
  const [savingVepari, setSavingVepari] = useState(false);

  const [users, setUsers] = useState([]);
  const [newUser, setNewUser] = useState({ name: '', username: '', password: '', role: 'operator' });

  const [shapes, setShapes] = useState(DIAMOND_SHAPES);
  const [newShape, setNewShape] = useState('');

  const load = useCallback(async () => {
    try {
      const [sRes, vRes, uRes] = await Promise.all([
        apiRequest('/api/admin/settings', { portal: 'admin' }),
        apiRequest('/api/veparis', { portal: 'admin' }),
        apiRequest('/api/admin/users', { portal: 'admin' }),
      ]);
      const vList = vRes.veparis || [];
      setSettings({
        ...sRes.settings,
        majuriSlabs:
          Array.isArray(sRes.settings?.majuriSlabs) && sRes.settings.majuriSlabs.length > 0
            ? sRes.settings.majuriSlabs
            : DEFAULT_MAJURI_SLABS,
      });
      setVeparis(vList);
      onVeparisChanged?.(vList);

      const target = vList.find((v) => v.id === selectedVepariId) || vList[0];
      if (target) {
        setSelectedVepariId(target.id);
        setEditingSlabs(
          Array.isArray(target.majuriSlabs) && target.majuriSlabs.length > 0
            ? target.majuriSlabs.map((s) => ({ ...s }))
            : DEFAULT_MAJURI_SLABS.map((s) => ({ ...s }))
        );
      }
      setUsers(uRes.users || []);
      const sList = Array.isArray(sRes.settings?.shapes) && sRes.settings.shapes.length > 0
        ? sRes.settings.shapes
        : DIAMOND_SHAPES;
      setShapes(sList);
      onShapesChanged?.(sList);
    } catch (err) {
      addToast(err.message, 'error');
    }
  }, [addToast, selectedVepariId, onVeparisChanged]);

  useEffect(() => {
    load();
  }, []);

  function handleSelectVepari(id) {
    setSelectedVepariId(id);
    const v = veparis.find((item) => item.id === id);
    if (v) {
      setEditingSlabs(
        Array.isArray(v.majuriSlabs) && v.majuriSlabs.length > 0
          ? v.majuriSlabs.map((s) => ({ ...s }))
          : DEFAULT_MAJURI_SLABS.map((s) => ({ ...s }))
      );
    }
  }

  async function saveSettings(e) {
    e?.preventDefault?.();
    try {
      const res = await apiRequest('/api/admin/settings', {
        method: 'PUT',
        body: settings,
        portal: 'admin',
      });
      setSettings(res.settings);
      onSettingsChanged?.(res.settings);
      addToast('Company settings saved.', 'success');
    } catch (err) {
      addToast(err.message, 'error');
    }
  }

  async function handleSaveVepariSlabs() {
    const target = veparis.find((v) => v.id === selectedVepariId);
    if (!target) return;
    setSavingVepari(true);
    try {
      const res = await apiRequest(`/api/veparis/${target.id}`, {
        method: 'PUT',
        body: { majuriSlabs: editingSlabs },
        portal: 'admin',
      });
      const updatedList = veparis.map((v) => (v.id === target.id ? res.vepari : v));
      setVeparis(updatedList);
      onVeparisChanged?.(updatedList);
      setEditingSlabs(res.vepari.majuriSlabs.map((s) => ({ ...s })));
      if (target.isDefault) {
        onSettingsChanged?.({ majuriSlabs: res.vepari.majuriSlabs });
      }
      addToast(`Saved Majuri slabs for ${target.name}.`, 'success');
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setSavingVepari(false);
    }
  }

  async function handleCreateVepari(e) {
    e.preventDefault();
    if (!newVepari.name.trim()) return;
    setSavingVepari(true);
    try {
      const res = await apiRequest('/api/veparis', {
        method: 'POST',
        body: {
          ...newVepari,
          majuriSlabs: editingSlabs.map((s) => ({ ...s })),
        },
        portal: 'admin',
      });
      const updatedList = [...veparis, res.vepari];
      setVeparis(updatedList);
      onVeparisChanged?.(updatedList);
      setSelectedVepariId(res.vepari.id);
      setEditingSlabs(res.vepari.majuriSlabs.map((s) => ({ ...s })));
      setNewVepari({ name: '', phone: '', city: 'Surat', notes: '' });
      setShowAddVepari(false);
      addToast(`Added Vepari "${res.vepari.name}". Set their rates and click Save Slabs!`, 'success');
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setSavingVepari(false);
    }
  }

  async function handleDeleteVepari() {
    const target = veparis.find((v) => v.id === selectedVepariId);
    if (!target || target.isDefault) return;
    if (!window.confirm(`Delete Vepari "${target.name}"? Their packets will move to Default.`)) return;
    try {
      await apiRequest(`/api/veparis/${target.id}`, { method: 'DELETE', portal: 'admin' });
      const remaining = veparis.filter((v) => v.id !== target.id);
      setVeparis(remaining);
      onVeparisChanged?.(remaining);
      if (remaining[0]) {
        setSelectedVepariId(remaining[0].id);
        setEditingSlabs(remaining[0].majuriSlabs.map((s) => ({ ...s })));
      }
      addToast(`Deleted Vepari "${target.name}".`, 'success');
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

  async function handleAddShape(e) {
    e.preventDefault();
    if (!newShape.trim()) return;
    try {
      const res = await apiRequest('/api/shapes', {
        method: 'POST',
        body: { name: newShape.trim() },
        portal: 'admin',
      });
      setShapes(res.shapes);
      onShapesChanged?.(res.shapes);
      setNewShape('');
      addToast(`Added cut "${res.added}".`, 'success');
    } catch (err) {
      addToast(err.message, 'error');
    }
  }

  async function handleRemoveShape(name) {
    if (!window.confirm(`Remove cut / shape "${name}"?`)) return;
    try {
      const res = await apiRequest(`/api/shapes/${encodeURIComponent(name)}`, {
        method: 'DELETE',
        portal: 'admin',
      });
      setShapes(res.shapes);
      onShapesChanged?.(res.shapes);
      addToast(`Removed cut "${name}".`, 'success');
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

  const activeVepari = veparis.find((v) => v.id === selectedVepariId) || veparis[0] || null;

  return (
    <>
      <div className="admin-topbar">
        <div>
          <h1 style={{ margin: 0, fontSize: 19, fontWeight: 800 }}>Users, Vepari Slabs &amp; Settings</h1>
          <p style={{ margin: 0, fontSize: 12.5, color: 'var(--text-muted)' }}>
            Manage Vepari-wise Majuri rate slabs, staff operator accounts, and company settings.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button className="btn btn-danger btn-sm" onClick={handleResetDemo}>
            <RotateCcw size={14} />
            Reset Demo
          </button>
        </div>
      </div>

      <div className="admin-page">
        {/* Diamond Cuts / Shapes Master (Add / Remove) */}
        <div className="card">
          <div className="card-header" style={{ flexWrap: 'wrap', gap: 12 }}>
            <div>
              <h2 className="card-title">
                <Scissors size={17} color="#4f46e5" />
                Diamond Cuts / Shapes ({shapes.length})
              </h2>
              <p className="card-subtitle">
                Add Packet dropdown ma aavta Cuts / Shapes add athva remove karo.
              </p>
            </div>
            <form onSubmit={handleAddShape} style={{ display: 'flex', gap: 8 }}>
              <input
                className="input"
                style={{ width: 200 }}
                placeholder="New cut e.g. Heart"
                value={newShape}
                onChange={(e) => setNewShape(e.target.value)}
              />
              <button type="submit" className="btn btn-primary btn-sm">
                <Plus size={14} /> Add Cut
              </button>
            </form>
          </div>
          <div className="card-body" style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {shapes.map((s) => (
              <span key={s} className="cut-pill">
                {s}
                <button type="button" title={`Remove ${s}`} onClick={() => handleRemoveShape(s)}>
                  <X size={14} />
                </button>
              </span>
            ))}
          </div>
        </div>

        {/* Vepari-Wise Carat Majuri Rate Slabs */}
        <div className="card" style={{ borderColor: '#a7f3d0' }}>
          <div className="card-header" style={{ flexWrap: 'wrap', gap: 12 }}>
            <div>
              <h2 className="card-title" style={{ color: '#065f46' }}>
                <IndianRupee size={17} color="#059669" />
                Vepari-Wise Majuri Rate Slabs (Rough Weight &rarr; ₹/Carat)
              </h2>
              <p className="card-subtitle">
                Darek Vepari mate alag alag majuri slab set karo — select karo, rate badlo, ane Save Slabs dabavo.
              </p>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => setShowAddVepari(true)}
              >
                <Plus size={14} />
                Add New Vepari
              </button>
              <button
                type="button"
                className="btn btn-emerald btn-sm"
                disabled={savingVepari || !activeVepari}
                onClick={handleSaveVepariSlabs}
              >
                <Save size={14} />
                {savingVepari ? 'Saving...' : 'Save Slabs'}
              </button>
            </div>
          </div>

          <div
            style={{
              padding: '14px 20px',
              background: '#f8fafc',
              borderBottom: '1px solid var(--border)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 12,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', flex: 1 }}>
              <Store size={17} color="#1d4ed8" />
              <label style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-secondary)' }}>
                Select Vepari:
              </label>
              <select
                className="select"
                style={{ minWidth: 240, maxWidth: 340, fontWeight: 600 }}
                value={selectedVepariId}
                onChange={(e) => handleSelectVepari(e.target.value)}
              >
                {veparis.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}{v.city ? ` (${v.city})` : ''}{v.isDefault ? ' ★ Default' : ''}
                  </option>
                ))}
              </select>
            </div>

            {activeVepari && !activeVepari.isDefault && (
              <button
                type="button"
                className="btn btn-danger btn-sm"
                onClick={handleDeleteVepari}
              >
                <Trash2 size={14} />
                Delete Vepari
              </button>
            )}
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
                {editingSlabs.map((slab, idx) => (
                  <tr key={slab.id || idx}>
                    <td>
                      <input
                        className="input mono"
                        type="number"
                        step="0.01"
                        style={{ maxWidth: 160 }}
                        value={slab.minCarat}
                        onChange={(e) => {
                          const next = editingSlabs.slice();
                          next[idx] = { ...next[idx], minCarat: e.target.value };
                          setEditingSlabs(next);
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
                          const next = editingSlabs.slice();
                          next[idx] = {
                            ...next[idx],
                            maxCarat: e.target.value === '' ? null : e.target.value,
                          };
                          setEditingSlabs(next);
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
                          const next = editingSlabs.slice();
                          next[idx] = { ...next[idx], ratePerCarat: e.target.value };
                          setEditingSlabs(next);
                        }}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="op-grid" style={{ gridTemplateColumns: '1fr 1.15fr' }}>
          {/* Company Settings */}
          <div className="card">
            <div className="card-header">
              <h2 className="card-title">Company &amp; Barcode Settings</h2>
            </div>
            <form onSubmit={saveSettings} className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="form-grid-2">
                <div className="field">
                  <label>Company Name</label>
                  <input
                    className="input"
                    value={settings.companyName}
                    onChange={(e) => setSettings({ ...settings, companyName: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>Mobile No (Barcode Sticker Print)</label>
                  <input
                    className="input mono"
                    value={settings.companyPhone ?? '9033718186'}
                    onChange={(e) => setSettings({ ...settings, companyPhone: e.target.value })}
                  />
                </div>
              </div>
              <div className="field">
                <label>City</label>
                <input
                  className="input"
                  value={settings.defaultCity || ''}
                  onChange={(e) => setSettings({ ...settings, defaultCity: e.target.value })}
                />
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

      {/* Add New Vepari Modal */}
      {showAddVepari && (
        <div className="modal-backdrop" onClick={() => setShowAddVepari(false)}>
          <div className="modal" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="card-title">
                <Store size={18} color="#1d4ed8" />
                Add New Vepari / Party
              </h3>
              <button className="icon-btn" onClick={() => setShowAddVepari(false)}>
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleCreateVepari}>
              <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div className="field">
                  <label>Vepari Name *</label>
                  <input
                    className="input"
                    required
                    placeholder="e.g. Shreeji Gems"
                    value={newVepari.name}
                    onChange={(e) => setNewVepari({ ...newVepari, name: e.target.value })}
                    autoFocus
                  />
                </div>
                <div className="form-grid-2">
                  <div className="field">
                    <label>Phone</label>
                    <input
                      className="input"
                      placeholder="e.g. 98250 12345"
                      value={newVepari.phone}
                      onChange={(e) => setNewVepari({ ...newVepari, phone: e.target.value })}
                    />
                  </div>
                  <div className="field">
                    <label>City</label>
                    <input
                      className="input"
                      placeholder="Surat"
                      value={newVepari.city}
                      onChange={(e) => setNewVepari({ ...newVepari, city: e.target.value })}
                    />
                  </div>
                </div>
                <div className="field">
                  <label>Notes</label>
                  <textarea
                    className="textarea"
                    placeholder="Optional party note..."
                    value={newVepari.notes}
                    onChange={(e) => setNewVepari({ ...newVepari, notes: e.target.value })}
                  />
                </div>
                <p style={{ margin: 0, fontSize: 12, color: 'var(--text-muted)' }}>
                  Current rate slabs will be copied as starting rates — you can customize and save them right after adding!
                </p>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-outline" onClick={() => setShowAddVepari(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-emerald" disabled={savingVepari}>
                  {savingVepari ? 'Adding...' : 'Add Vepari'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
