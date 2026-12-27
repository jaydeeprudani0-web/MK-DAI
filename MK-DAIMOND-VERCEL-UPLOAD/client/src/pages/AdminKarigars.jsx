import React, { useEffect, useState, useCallback } from 'react';
import { Plus, Pencil, Trash2, X, Users } from 'lucide-react';
import { apiRequest, formatCarat } from '../api.js';

const DEPARTMENTS = ['Sarin', 'Blocking', 'Ghat', 'Table', 'Polish', 'Checking'];

export default function AdminKarigars({ addToast }) {
  const [karigars, setKarigars] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    code: '',
    name: '',
    phone: '',
    department: 'Polish',
    ratePerCarat: '',
    active: true,
    notes: '',
  });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await apiRequest('/api/karigars', { portal: 'admin' });
      setKarigars(res.karigars || []);
    } catch (err) {
      addToast(err.message, 'error');
    }
  }, [addToast]);

  useEffect(() => {
    load();
  }, [load]);

  function openNew() {
    setEditing(null);
    setForm({ code: '', name: '', phone: '', department: 'Polish', ratePerCarat: '', active: true, notes: '' });
    setShowModal(true);
  }

  function openEdit(k) {
    setEditing(k);
    setForm({
      code: k.code,
      name: k.name,
      phone: k.phone || '',
      department: k.department || 'Polish',
      ratePerCarat: k.ratePerCarat ?? '',
      active: k.active,
      notes: k.notes || '',
    });
    setShowModal(true);
  }

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await apiRequest(`/api/karigars/${editing.id}`, { method: 'PUT', body: form, portal: 'admin' });
        addToast(`Updated ${form.name}`, 'success');
      } else {
        await apiRequest('/api/karigars', { method: 'POST', body: form, portal: 'admin' });
        addToast(`Added karigar ${form.name}`, 'success');
      }
      setShowModal(false);
      load();
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(k) {
    if (!window.confirm(`Delete karigar ${k.name}?`)) return;
    try {
      await apiRequest(`/api/karigars/${k.id}`, { method: 'DELETE', portal: 'admin' });
      addToast(`Deleted ${k.name}`, 'success');
      load();
    } catch (err) {
      addToast(err.message, 'error');
    }
  }

  return (
    <>
      <div className="admin-topbar">
        <div>
          <h1 style={{ margin: 0, fontSize: 19, fontWeight: 800 }}>Karigar Master</h1>
          <p style={{ margin: 0, fontSize: 12.5, color: 'var(--text-muted)' }}>
            Manage artisan accounts, rates per carat, pending packets &amp; total jama totals.
          </p>
        </div>
        <button className="btn btn-primary btn-sm" onClick={openNew}>
          <Plus size={15} />
          Add Karigar
        </button>
      </div>

      <div className="admin-page">
        <div className="card">
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Karigar Name</th>
                  <th>Phone</th>
                  <th>Department</th>
                  <th className="text-right">Rate/ct (₹)</th>
                  <th className="text-right">Pending Pkt</th>
                  <th className="text-right">Pending Wt</th>
                  <th className="text-right">Total Jama</th>
                  <th className="text-right">Total Loss</th>
                  <th>Status</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {karigars.map((k) => (
                  <tr key={k.id}>
                    <td className="mono" style={{ fontWeight: 700 }}>{k.code}</td>
                    <td style={{ fontWeight: 700 }}>{k.name}</td>
                    <td className="mono" style={{ fontSize: 12.5 }}>{k.phone || '—'}</td>
                    <td>{k.department}</td>
                    <td className="text-right mono">₹{k.ratePerCarat}</td>
                    <td className="text-right mono" style={{ fontWeight: 700, color: k.pendingCount > 0 ? '#b45309' : 'var(--text-muted)' }}>
                      {k.pendingCount}
                    </td>
                    <td className="text-right mono">{formatCarat(k.pendingWeight)}</td>
                    <td className="text-right mono">{k.totalJamaCount} ({formatCarat(k.totalJamaWeight)} ct)</td>
                    <td className="text-right mono">{formatCarat(k.totalLossWeight)} ct</td>
                    <td>
                      <span className={`badge ${k.active ? 'badge-completed' : 'badge-inactive'}`}>
                        {k.active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6 }}>
                        <button className="icon-btn" onClick={() => openEdit(k)}>
                          <Pencil size={14} />
                        </button>
                        <button className="icon-btn danger" onClick={() => handleDelete(k)}>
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

      {showModal && (
        <div className="modal-backdrop" onClick={() => setShowModal(false)}>
          <div className="modal" style={{ maxWidth: 520 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="card-title">
                <Users size={18} />
                {editing ? 'Edit Karigar' : 'Add New Karigar'}
              </h3>
              <button className="icon-btn" onClick={() => setShowModal(false)}>
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleSave}>
              <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div className="form-grid-2">
                  <div className="field">
                    <label>Karigar Name *</label>
                    <input
                      className="input"
                      required
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                    />
                  </div>
                  <div className="field">
                    <label>Code (Auto if blank)</label>
                    <input
                      className="input mono"
                      placeholder="KRG-06"
                      value={form.code}
                      onChange={(e) => setForm({ ...form, code: e.target.value })}
                    />
                  </div>
                </div>
                <div className="form-grid-3">
                  <div className="field">
                    <label>Phone</label>
                    <input
                      className="input"
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    />
                  </div>
                  <div className="field">
                    <label>Department</label>
                    <select
                      className="select"
                      value={form.department}
                      onChange={(e) => setForm({ ...form, department: e.target.value })}
                    >
                      {DEPARTMENTS.map((d) => (
                        <option key={d} value={d}>{d}</option>
                      ))}
                    </select>
                  </div>
                  <div className="field">
                    <label>Rate / Carat (₹)</label>
                    <input
                      className="input mono"
                      type="number"
                      min="0"
                      value={form.ratePerCarat}
                      onChange={(e) => setForm({ ...form, ratePerCarat: e.target.value })}
                    />
                  </div>
                </div>
                {editing && (
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 600 }}>
                    <input
                      type="checkbox"
                      checked={form.active}
                      onChange={(e) => setForm({ ...form, active: e.target.checked })}
                    />
                    Active Karigar (available in Operator Scanner dropdown)
                  </label>
                )}
                <div className="field">
                  <label>Notes</label>
                  <textarea
                    className="textarea"
                    value={form.notes}
                    onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-outline" onClick={() => setShowModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving...' : editing ? 'Update Karigar' : 'Add Karigar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
