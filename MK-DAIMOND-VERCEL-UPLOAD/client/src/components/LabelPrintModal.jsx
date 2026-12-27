import React from 'react';
import { Printer, X } from 'lucide-react';
import BarcodeSvg from './BarcodeSvg.jsx';
import { formatCarat } from '../api.js';

export default function LabelPrintModal({ diamond, companyName = 'MD Diamond', onClose }) {
  if (!diamond) return null;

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
            <div style={{ fontSize: 11, color: '#475569', marginBottom: 6 }}>
              Kapan: <strong>{diamond.kapanNo}</strong> &bull; Lot: <strong>{diamond.lotNo}</strong>
              {diamond.jangadNo ? (
                <>
                  {' '}
                  &bull; Jgd: <strong>{diamond.jangadNo}</strong>
                </>
              ) : null}
            </div>
            <BarcodeSvg value={diamond.barcode} height={54} width={1.9} fontSize={13} />
            <div className="sticker-meta">
              <span>{diamond.shape}</span>
              <span>
                {diamond.color} / {diamond.clarity} / {diamond.cut}
              </span>
              <span className="mono">{formatCarat(diamond.currentWeight)} ct</span>
            </div>
          </div>
          <p style={{ fontSize: 12, color: 'var(--text-muted)', textAlign: 'center', marginTop: 14 }}>
            Compatible with thermal sticker printers (e.g., TSC / Zebra / Argox 50×25mm or 75×38mm) and normal A4 printers.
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
