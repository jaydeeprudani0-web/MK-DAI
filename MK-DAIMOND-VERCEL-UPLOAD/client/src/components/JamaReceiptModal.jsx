import React from 'react';
import { Printer, X, CheckCircle2 } from 'lucide-react';
import BarcodeSvg from './BarcodeSvg.jsx';
import { formatCarat, formatDateTime } from '../api.js';
import { ConditionBadge } from './StatusBadge.jsx';

export default function JamaReceiptModal({ receipt, onClose }) {
  if (!receipt) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3 className="card-title">
            <CheckCircle2 size={18} color="#059669" />
            Diamond Return Jama Slip
          </h3>
          <button className="icon-btn" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="modal-body">
          <div className="receipt-box printable-sticker">
            <div style={{ textAlign: 'center', borderBottom: '1.5px dashed #94a3b8', paddingBottom: 10 }}>
              <div style={{ fontWeight: 800, fontSize: 17, letterSpacing: '0.04em', textTransform: 'uppercase' }}>
                {receipt.companyName || 'MK Diamond'}
              </div>
              <div style={{ fontSize: 11.5, color: '#475569' }}>
                KARIGAR RETURN JAMA RECEIPT {receipt.companyCity ? `• ${receipt.companyCity}` : ''}
              </div>
              <div style={{ marginTop: 6 }}>
                <BarcodeSvg value={receipt.barcode} height={38} width={1.5} fontSize={12} />
              </div>
            </div>

            <div className="receipt-rows">
              <div className="receipt-row">
                <span>Receipt / TX No</span>
                <strong className="mono">{receipt.txNo}</strong>
              </div>
              <div className="receipt-row">
                <span>Date &amp; Time</span>
                <strong>{formatDateTime(receipt.createdAt)}</strong>
              </div>
              <div className="receipt-row">
                <span>Karigar</span>
                <strong>
                  {receipt.karigarName}
                  {receipt.karigarCode ? ` (${receipt.karigarCode})` : ''}
                </strong>
              </div>
              {(receipt.kapanNo || receipt.lotNo) && (
                <div className="receipt-row">
                  <span>Kapan / Lot</span>
                  <strong className="mono">
                    {receipt.kapanNo || '—'} / {receipt.lotNo || '—'}
                  </strong>
                </div>
              )}
              <div className="receipt-row">
                <span>Stage &amp; Pieces</span>
                <strong>
                  {receipt.stage} • {receipt.pieces || 1} pcs
                </strong>
              </div>
              <div className="receipt-row">
                <span>Return Condition</span>
                <ConditionBadge condition={receipt.returnCondition || 'ok'} />
              </div>
            </div>

            <div className="receipt-weights">
              <div>
                <div className="spec-label">Issue Wt</div>
                <div className="mono" style={{ fontSize: 14, fontWeight: 700 }}>
                  {formatCarat(receipt.issueWeight)} ct
                </div>
              </div>
              <div>
                <div className="spec-label">Return Jama</div>
                <div className="mono" style={{ fontSize: 14, fontWeight: 800, color: '#047857' }}>
                  {formatCarat(receipt.jamaWeight)} ct
                </div>
              </div>
              <div>
                <div className="spec-label">Weight Loss</div>
                <div className="mono" style={{ fontSize: 14, fontWeight: 700, color: '#b45309' }}>
                  {formatCarat(receipt.weightLoss)} ct
                </div>
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '10px 12px',
                borderRadius: 8,
                background: '#f1f5f9',
                marginTop: 10,
                fontSize: 13,
              }}
            >
              <span>
                Labour Charge
                {receipt.ratePerCarat ? ` (@ ₹${receipt.ratePerCarat}/ct)` : ''}
              </span>
              <strong className="mono" style={{ fontSize: 15 }}>
                ₹{Number(receipt.labourAmount || 0).toFixed(2)}
              </strong>
            </div>

            {receipt.notes && (
              <div style={{ fontSize: 11.5, color: '#475569', marginTop: 8 }}>
                <strong>Remark:</strong> {receipt.notes}
              </div>
            )}

            <div className="receipt-signs">
              <div>
                <div className="sign-line" />
                <span>Karigar Sign</span>
              </div>
              <div>
                <div className="sign-line" />
                <span>Received By ({receipt.operatorName || 'Staff'})</span>
              </div>
            </div>
          </div>
        </div>

        <div className="modal-footer">
          <button className="btn btn-outline" onClick={onClose}>
            Close
          </button>
          <button className="btn btn-emerald" onClick={() => window.print()}>
            <Printer size={16} />
            Print Jama Slip
          </button>
        </div>
      </div>
    </div>
  );
}
