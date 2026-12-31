import React from 'react';
import { Printer, X } from 'lucide-react';
import BarcodeSvg from './BarcodeSvg.jsx';
import { formatCarat } from '../api.js';

export default function LabelPrintModal({ diamond, companyName = 'MK Diamond', onClose }) {
  if (!diamond) return null;
  const expectedWt = diamond.expectedWeight ?? diamond.currentWeight ?? diamond.roughWeight;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" style={{ maxWidth: 440 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3 className="card-title">
            <Printer size={18} />
            Print Packet Barcode Label
          </h3>
          <button className="icon-btn" onClick={onClose}>
            <X size={16} />
          </button>
        </div>
        <div className="modal-body">
          <div className="barcode-sticker printable-sticker">
            <div style={{ fontWeight: 800, fontSize: 14, letterSpacing: '0.06em', textTransform: 'uppercase' }}>
              {companyName}
            </div>
            <div style={{ fontSize: 11, color: '#475569', marginBottom: 4 }}>
              Kapan: <strong>{diamond.kapanNo}</strong> &bull; Lot: <strong>{diamond.lotNo}</strong>
              {diamond.jangadNo ? (
                <>
                  {' '}
                  &bull; Jgd: <strong>{diamond.jangadNo}</strong>
                </>
              ) : null}
            </div>
            {diamond.vepariName && (
              <div style={{ fontSize: 10.5, fontWeight: 700, color: '#1e3a8a', marginBottom: 4 }}>
                Vepari: {diamond.vepariName}
              </div>
            )}
            <BarcodeSvg value={diamond.barcode} height={50} width={1.85} fontSize={13} />
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: 6,
                marginTop: 6,
                padding: '5px 8px',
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
            <div className="sticker-meta" style={{ marginTop: 2, paddingTop: 5 }}>
              <span>{diamond.shape}</span>
              <span>
                {diamond.color} / {diamond.clarity} / {diamond.cut}
              </span>
              <span className="mono">{diamond.pieces || 1} pcs</span>
            </div>
          </div>
          <p style={{ fontSize: 12, color: 'var(--text-muted)', textAlign: 'center', marginTop: 14 }}>
            Sticker ma <strong>Rough Weight</strong> ane <strong>Expected Weight</strong> banne print thase (Thermal 50×25mm / 75×38mm &amp; A4 supported).
          </p>
        </div>
        <div className="modal-footer">
          <button className="btn btn-outline" onClick={onClose}>
            Close
          </button>
          <button className="btn btn-primary" onClick={() => window.print()}>
            <Printer size={16} />
            Print Sticker
          </button>
        </div>
      </div>
    </div>
  );
}
