import React, { useState, useEffect } from 'react';
import { X, Gem, IndianRupee, Plus } from 'lucide-react';
import {
  apiRequest,
  calculateMajuri,
  formatINR,
  DEFAULT_MAJURI_SLABS,
  DIAMOND_SHAPES,
  DIAMOND_COLORS,
  DIAMOND_CLARITIES,
  DIAMOND_GRADES,
  PROCESS_STAGES,
} from '../api.js';

const INITIAL = {
  barcode: '',
  kapanNo: '',
  vepariId: '',
  vepariRate: '',
  shape: 'Round',
  roughWeight: '',
  expectedWeight: '',
  pieces: 1,
  color: 'E',
  clarity: 'VVS2',
  cut: 'EX',
  polishGrade: 'EX',
  symmetry: 'EX',
  stage: 'Ready for Issue',
  notes: '',
};

export default function NewDiamondModal({
  portal = 'operator',
  editDiamond = null,
  majuriSlabs = DEFAULT_MAJURI_SLABS,
  veparis = [],
  shapes = DIAMOND_SHAPES,
  onVepariAdded,
  onClose,
  onSaved,
}) {
  const [form, setForm] = useState(INITIAL);
  const [localVeparis, setLocalVeparis] = useState(veparis);
  const [showQuickVepari, setShowQuickVepari] = useState(false);
  const [newVepariName, setNewVepariName] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setLocalVeparis(veparis);
  }, [veparis]);

  useEffect(() => {
    const defaultVepId = localVeparis[0]?.id || 'vep-default';
    if (editDiamond) {
      setForm({
        barcode: editDiamond.barcode || '',
        kapanNo: editDiamond.kapanNo || '',
        vepariId: editDiamond.vepariId || defaultVepId,
        vepariRate: editDiamond.vepariRate ? String(editDiamond.vepariRate) : '',
        shape: editDiamond.shape || 'Round',
        roughWeight: editDiamond.roughWeight ?? '',
        expectedWeight: editDiamond.expectedWeight ?? editDiamond.currentWeight ?? '',
        pieces: editDiamond.pieces ?? 1,
        color: editDiamond.color || 'E',
        clarity: editDiamond.clarity || 'VS1',
        cut: editDiamond.cut || 'EX',
        polishGrade: editDiamond.polishGrade || 'EX',
        symmetry: editDiamond.symmetry || 'EX',
        stage: editDiamond.stage || 'Ready for Issue',
        notes: editDiamond.notes || '',
      });
    } else {
      setForm({ ...INITIAL, vepariId: defaultVepId });
    }
  }, [editDiamond]);

  const setField = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const selectedVepari =
    localVeparis.find((v) => v.id === form.vepariId) || localVeparis[0] || null;
  const activeSlabs =
    selectedVepari?.majuriSlabs?.length > 0 ? selectedVepari.majuriSlabs : majuriSlabs;

  async function handleQuickAddVepari() {
    if (!newVepariName.trim()) return;
    try {
      const res = await apiRequest('/api/veparis', {
        method: 'POST',
        body: { name: newVepariName.trim() },
        portal: 'admin',
      });
      const updated = [...localVeparis, res.vepari];
      setLocalVeparis(updated);
      setField('vepariId', res.vepari.id);
      setNewVepariName('');
      setShowQuickVepari(false);
      onVepariAdded?.(res.vepari);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const finalRough = Number(form.roughWeight);
      const finalExpected =
        form.expectedWeight !== '' ? Number(form.expectedWeight) : finalRough;
      const finalVepariRate = Number(form.vepariRate || 0);
      const payload = {
        ...form,
        vepariId: form.vepariId || localVeparis[0]?.id || undefined,
        vepariRate: finalVepariRate,
        vepariAmount: Math.round(finalRough * finalVepariRate * 100) / 100,
        roughWeight: finalRough,
        expectedWeight: finalExpected,
        currentWeight: finalRough,
        pieces: Number(form.pieces || 1),
      };
      const res = editDiamond
        ? await apiRequest(`/api/diamonds/${editDiamond.id}`, { method: 'PUT', body: payload, portal })
        : await apiRequest('/api/diamonds', { method: 'POST', body: payload, portal });
      onSaved(res.diamond, Boolean(editDiamond));
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  const roughWtNum = Number(form.roughWeight || 0);
  const vepariRateNum = Number(form.vepariRate || 0);
  const vepariBillTotal = Math.round(roughWtNum * vepariRateNum * 100) / 100;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3 className="card-title">
            <Gem size={18} color="#1d4ed8" />
            {editDiamond ? `Edit Packet — ${editDiamond.barcode}` : 'Add New Diamond Packet'}
          </h3>
          <button className="icon-btn" onClick={onClose}>
            <X size={16} />
          </button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {error && <div className="error-banner">{error}</div>}

            {/* Vepari Selector */}
            <div className="form-grid-2">
              <div className="field">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <label>Vepari / Party</label>
                  {portal === 'admin' && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      style={{ padding: '2px 8px', fontSize: 11.5, color: 'var(--primary)' }}
                      onClick={() => setShowQuickVepari((s) => !s)}
                    >
                      <Plus size={12} /> Add New Vepari
                    </button>
                  )}
                </div>
                {showQuickVepari ? (
                  <div style={{ display: 'flex', gap: 6 }}>
                    <input
                      className="input"
                      placeholder="New Vepari name..."
                      value={newVepariName}
                      onChange={(e) => setNewVepariName(e.target.value)}
                    />
                    <button type="button" className="btn btn-emerald btn-sm" onClick={handleQuickAddVepari}>
                      Save
                    </button>
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => setShowQuickVepari(false)}>
                      X
                    </button>
                  </div>
                ) : (
                  <select
                    className="select"
                    value={form.vepariId || localVeparis[0]?.id || ''}
                    onChange={(e) => setField('vepariId', e.target.value)}
                  >
                    {localVeparis.length === 0 ? (
                      <option value="vep-default">MK Diamond (Default)</option>
                    ) : (
                      localVeparis.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.name}{v.city ? ` (${v.city})` : ''}
                        </option>
                      ))
                    )}
                  </select>
                )}
              </div>

              <div className="field">
                <label>Vepari Bhav / Rate (₹ per ct)</label>
                <input
                  className="input mono"
                  type="number"
                  step="1"
                  min="0"
                  placeholder="Kya bhav na hira che e.g. 2500"
                  value={form.vepariRate}
                  onChange={(e) => setField('vepariRate', e.target.value)}
                />
              </div>
            </div>

            <div className="form-grid-2">
              <div className="field">
                <label>Barcode (Auto 6-digit if blank)</label>
                <input
                  className="input mono"
                  placeholder="Auto e.g. 100001"
                  value={form.barcode}
                  onChange={(e) => setField('barcode', e.target.value)}
                />
              </div>
              <div className="field">
                <label>Kapan No *</label>
                <input
                  className="input"
                  required
                  placeholder="e.g. KP-108"
                  value={form.kapanNo}
                  onChange={(e) => setField('kapanNo', e.target.value)}
                />
              </div>
            </div>

            <div className="form-grid-2">
              <div className="field">
                <label>Rough Weight (ct) *</label>
                <input
                  className="input mono"
                  type="number"
                  step="0.001"
                  min="0.001"
                  required
                  placeholder="e.g. 2.500"
                  value={form.roughWeight}
                  onChange={(e) => setField('roughWeight', e.target.value)}
                />
              </div>
              <div className="field">
                <label>Expected Weight (Print Only, ct)</label>
                <input
                  className="input mono"
                  type="number"
                  step="0.001"
                  min="0.001"
                  placeholder="e.g. 1.250"
                  value={form.expectedWeight}
                  onChange={(e) => setField('expectedWeight', e.target.value)}
                />
              </div>
            </div>

            {/* Live Majuri (Rough Weight ONLY) + Vepari Bhav Total Preview */}
            {roughWtNum > 0 && (() => {
              const m = calculateMajuri(roughWtNum, activeSlabs);
              return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: 10,
                      padding: '10px 14px',
                      borderRadius: 10,
                      background: 'linear-gradient(135deg, #ecfdf5 0%, #eff6ff 100%)',
                      border: '1.5px solid #6ee7b7',
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 11, fontWeight: 700, color: '#065f46', textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: 4 }}>
                        <IndianRupee size={13} />
                        Karigar Majuri (Rough Wt ONLY) — {selectedVepari?.name || 'Default'} ({m.slabLabel})
                      </div>
                      <div style={{ fontSize: 12.5, color: '#334155', marginTop: 2 }}>
                        Rough <span className="mono">{roughWtNum.toFixed(3)} ct</span> &times;{' '}
                        <strong className="mono">{formatINR(m.ratePerCarat, 0)}/ct</strong>
                      </div>
                    </div>
                    <div className="mono" style={{ fontSize: 20, fontWeight: 800, color: '#047857' }}>
                      {formatINR(m.totalMajuri)}
                    </div>
                  </div>

                  {vepariRateNum > 0 && (
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '9px 14px',
                        borderRadius: 10,
                        background: '#eff6ff',
                        border: '1.5px solid #93c5fd',
                      }}
                    >
                      <div style={{ fontSize: 12, fontWeight: 700, color: '#1e40af' }}>
                        Vepari Bill ({roughWtNum.toFixed(3)} ct &times; {formatINR(vepariRateNum, 0)}/ct)
                      </div>
                      <div className="mono" style={{ fontSize: 17, fontWeight: 800, color: '#1d4ed8' }}>
                        {formatINR(vepariBillTotal)}
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}

            <div className="form-grid-3">
              <div className="field">
                <label>Shape / Cut</label>
                <select className="select" value={form.shape} onChange={(e) => setField('shape', e.target.value)}>
                  {(shapes && shapes.length > 0 ? shapes : DIAMOND_SHAPES).map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Color</label>
                <select className="select" value={form.color} onChange={(e) => setField('color', e.target.value)}>
                  {DIAMOND_COLORS.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Clarity</label>
                <select className="select" value={form.clarity} onChange={(e) => setField('clarity', e.target.value)}>
                  {DIAMOND_CLARITIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="form-grid-3">
              <div className="field">
                <label>Cut</label>
                <select className="select" value={form.cut} onChange={(e) => setField('cut', e.target.value)}>
                  {DIAMOND_GRADES.map((g) => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Pieces</label>
                <input
                  className="input mono"
                  type="number"
                  min="1"
                  value={form.pieces}
                  onChange={(e) => setField('pieces', e.target.value)}
                />
              </div>
              <div className="field">
                <label>Stage</label>
                <select className="select" value={form.stage} onChange={(e) => setField('stage', e.target.value)}>
                  {PROCESS_STAGES.map((st) => (
                    <option key={st} value={st}>{st}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="field">
              <label>Notes</label>
              <textarea
                className="textarea"
                placeholder="Any remarks..."
                value={form.notes}
                onChange={(e) => setField('notes', e.target.value)}
              />
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-outline" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : editDiamond ? 'Update Packet' : 'Submit & Generate Barcode'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
