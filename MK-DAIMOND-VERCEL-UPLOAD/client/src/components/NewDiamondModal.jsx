import React, { useState, useEffect } from 'react';
import { X, Gem, IndianRupee } from 'lucide-react';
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
  lotNo: '',
  jangadNo: '',
  shape: 'Round',
  roughWeight: '',
  currentWeight: '',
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
  onClose,
  onSaved,
}) {
  const [form, setForm] = useState(INITIAL);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (editDiamond) {
      setForm({
        barcode: editDiamond.barcode || '',
        kapanNo: editDiamond.kapanNo || '',
        lotNo: editDiamond.lotNo || '',
        jangadNo: editDiamond.jangadNo || '',
        shape: editDiamond.shape || 'Round',
        roughWeight: editDiamond.roughWeight ?? '',
        currentWeight: editDiamond.currentWeight ?? '',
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
      setForm(INITIAL);
    }
  }, [editDiamond]);

  const setField = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const payload = {
        ...form,
        roughWeight: Number(form.roughWeight),
        currentWeight: form.currentWeight !== '' ? Number(form.currentWeight) : Number(form.roughWeight),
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
            <div className="form-grid-3">
              <div className="field">
                <label>Barcode (Auto if blank)</label>
                <input
                  className="input mono"
                  placeholder="Auto e.g. MDD-2026-0009"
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
              <div className="field">
                <label>Lot No *</label>
                <input
                  className="input"
                  required
                  placeholder="e.g. L-01"
                  value={form.lotNo}
                  onChange={(e) => setField('lotNo', e.target.value)}
                />
              </div>
            </div>

            <div className="form-grid-3">
              <div className="field">
                <label>Jangad No</label>
                <input
                  className="input"
                  placeholder="e.g. J-420"
                  value={form.jangadNo}
                  onChange={(e) => setField('jangadNo', e.target.value)}
                />
              </div>
              <div className="field">
                <label>Kachu Vajan / Rough Wt (ct) *</label>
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
                <label>Current Weight (ct)</label>
                <input
                  className="input mono"
                  type="number"
                  step="0.001"
                  min="0.001"
                  placeholder="Same as rough"
                  value={form.currentWeight}
                  onChange={(e) => setField('currentWeight', e.target.value)}
                />
              </div>
            </div>

            {/* Live Carat-Wise Majuri Preview (Indian ₹) */}
            {Number(form.roughWeight) > 0 && (() => {
              const m = calculateMajuri(form.roughWeight, majuriSlabs);
              return (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: 10,
                    padding: '12px 14px',
                    borderRadius: 10,
                    background: 'linear-gradient(135deg, #ecfdf5 0%, #eff6ff 100%)',
                    border: '1.5px solid #6ee7b7',
                  }}
                >
                  <div>
                    <div style={{ fontSize: 11, fontWeight: 700, color: '#065f46', textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: 4 }}>
                      <IndianRupee size={13} />
                      Auto Karigar Majuri ({m.slabLabel})
                    </div>
                    <div style={{ fontSize: 12.5, color: '#334155', marginTop: 2 }}>
                      <span className="mono">{Number(form.roughWeight).toFixed(3)} ct</span> &times;{' '}
                      <strong className="mono">{formatINR(m.ratePerCarat, 0)}/ct</strong>
                      {m.belowMin ? ' (default slab)' : ''}
                    </div>
                  </div>
                  <div className="mono" style={{ fontSize: 22, fontWeight: 800, color: '#047857' }}>
                    {formatINR(m.totalMajuri)}
                  </div>
                </div>
              );
            })()}

            <div className="form-grid-3">
              <div className="field">
                <label>Shape</label>
                <select className="select" value={form.shape} onChange={(e) => setField('shape', e.target.value)}>
                  {DIAMOND_SHAPES.map((s) => (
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
                placeholder="Any remarks about packet quality, priority, or party..."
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
