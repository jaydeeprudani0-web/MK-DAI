import React from 'react';
import { Printer, X } from 'lucide-react';
import BarcodeSvg from './BarcodeSvg.jsx';
import { formatCarat } from '../api.js';

export default function LabelPrintModal({
  diamond,
  companyName = 'MK Diamond',
  companyPhone = '9033718186',
  onClose,
}) {
  if (!diamond) return null;
  const expectedWt = diamond.expectedWeight ?? diamond.currentWeight ?? diamond.roughWeight;
  const displayPhone = companyPhone || '9033718186';

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" style={{ maxWidth: 480 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3 className="card-title">
            <Printer size={18} />
            Print Packet Barcode Label (4&quot; &times; 2&quot;)
          </h3>
          <button className="icon-btn" onClick={onClose}>
            <X size={16} />
          </button>
        </div>
        <div className="modal-body">
          <div className="barcode-sticker barcode-sticker-4x2 printable-sticker">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #cbd5e1', paddingBottom: 3, marginBottom: 4 }}>
              <span style={{ fontWeight: 800, fontSize: 13, letterSpacing: '0.05em', textTransform: 'uppercase' }}>
                {companyName}
              </span>
              <span className="mono" style={{ fontWeight: 800, fontSize: 11.5, color: '#0f172a' }}>
                Mob: {displayPhone}
              </span>
            </div>

            <div style={{ fontSize: 11, color: '#334155', marginBottom: 2, display: 'flex', justifyContent: 'space-between', gap: 6 }}>
              <span>Kapan: <strong>{diamond.kapanNo}</strong></span>
              {diamond.vepariName ? (
                <span style={{ fontWeight: 700, color: '#1e3a8a', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {diamond.vepariName}
                </span>
              ) : null}
            </div>

            <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <BarcodeSvg value={diamond.barcode} height={42} width={2.1} fontSize={13} />
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: 6,
                padding: '3px 4px',
                borderTop: '1px solid #cbd5e1',
                fontSize: 11,
                fontWeight: 700,
              }}
            >
              <div style={{ textAlign: 'left' }}>
                Rough Wt: <span className="mono">{formatCarat(diamond.roughWeight)} ct</span>
              </div>
              <div style={{ textAlign: 'right' }}>
                Expected Wt: <span className="mono">{formatCarat(expectedWt)} ct</span>
              </div>
            </div>

            <div className="sticker-meta" style={{ marginTop: 1, paddingTop: 3, fontSize: 10.5 }}>
              <span>{diamond.shape}</span>
              <span>
                {diamond.color} / {diamond.clarity} / {diamond.cut}
              </span>
              <span className="mono">{diamond.pieces || 1} pcs</span>
            </div>
          </div>
          <p style={{ fontSize: 12, color: 'var(--text-muted)', textAlign: 'center', marginTop: 12 }}>
            Exact <strong>4&quot; &times; 2&quot;</strong> thermal sticker size with permanent <strong>Mob: {displayPhone}</strong>, <strong>Rough Wt</strong>, and <strong>Expected Wt</strong>.
          </p>
        </div>
        <div className="modal-footer">
          <button className="btn btn-outline" onClick={onClose}>
            Close
          </button>
          <button className="btn btn-primary" onClick={() => window.print()}>
            <Printer size={16} />
            Print 4&times;2 Sticker
          </button>
        </div>
      </div>
    </div>
  );
}
