import React, { useEffect, useState, useCallback } from 'react';
import { Download, Search, Receipt } from 'lucide-react';
import { apiRequest, formatCarat, formatDateTime, downloadCsv } from '../api.js';
import { TxTypeBadge, ConditionBadge } from '../components/StatusBadge.jsx';
import JamaReceiptModal from '../components/JamaReceiptModal.jsx';

export default function AdminTransactions({ addToast }) {
  const [txs, setTxs] = useState([]);
  const [karigars, setKarigars] = useState([]);
  const [search, setSearch] = useState('');
  const [type, setType] = useState('all');
  const [karigarId, setKarigarId] = useState('all');
  const [date, setDate] = useState('');
  const [receipt, setReceipt] = useState(null);

  const load = useCallback(async () => {
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set('search', search.trim());
      if (type !== 'all') qs.set('type', type);
      if (karigarId !== 'all') qs.set('karigarId', karigarId);
      if (date) qs.set('date', date);
      const [tRes, kRes] = await Promise.all([
        apiRequest(`/api/transactions?${qs.toString()}`, { portal: 'admin' }),
        apiRequest('/api/karigars', { portal: 'admin' }),
      ]);
      setTxs(tRes.transactions || []);
      setKarigars(kRes.karigars || []);
    } catch (err) {
      addToast(err.message, 'error');
    }
  }, [search, type, karigarId, date, addToast]);

  useEffect(() => {
    load();
  }, [load]);

  async function openReceipt(txId) {
    try {
      const res = await apiRequest(`/api/transactions/${txId}/receipt`, { portal: 'admin' });
      setReceipt(res.receipt);
    } catch (err) {
      addToast(err.message, 'error');
    }
  }

  function exportLedger() {
    downloadCsv(
      `md-diamond-ledger-${new Date().toISOString().slice(0, 10)}.csv`,
      ['TX No', 'Barcode', 'Type', 'Karigar', 'Stage', 'Condition', 'Issue Wt', 'Return Jama Wt', 'Weight Loss', 'Labour (INR)', 'Pcs', 'Operator', 'Notes', 'Timestamp'],
      txs.map((t) => [
        t.txNo,
        t.barcode,
        t.type,
        t.karigarName,
        t.stage,
        t.type === 'jama' ? t.returnCondition || 'ok' : '',
        t.issueWeight,
        t.jamaWeight ?? '',
        t.weightLoss,
        t.labourAmount ?? '',
        t.pieces,
        t.operatorName,
        t.notes,
        t.createdAt,
      ])
    );
  }

  return (
    <>
      <div className="admin-topbar">
        <div>
          <h1 style={{ margin: 0, fontSize: 19, fontWeight: 800 }}>Issue / Return Jama Ledger</h1>
          <p style={{ margin: 0, fontSize: 12.5, color: 'var(--text-muted)' }}>
            Full immutable record of every barcode issue, return jama, condition, weight loss &amp; labour.
          </p>
        </div>
        <button className="btn btn-outline btn-sm" onClick={exportLedger}>
          <Download size={14} />
          Export CSV
        </button>
      </div>

      <div className="admin-page">
        <div className="card">
          <div className="card-header">
            <div className="filters-row" style={{ width: '100%' }}>
              <div style={{ position: 'relative', flex: 1, minWidth: 200 }}>
                <Search size={16} style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
                <input
                  className="input"
                  style={{ paddingLeft: 34 }}
                  placeholder="Search TX, barcode, karigar, notes..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <select className="select" style={{ width: 175 }} value={type} onChange={(e) => setType(e.target.value)}>
                <option value="all">All Types</option>
                <option value="issue">Issue Only</option>
                <option value="jama">Return Jama Only</option>
                <option value="hpht_issue">HPHT Issue Only</option>
                <option value="hpht_jama">HPHT Jama Only</option>
              </select>
              <select className="select" style={{ width: 200 }} value={karigarId} onChange={(e) => setKarigarId(e.target.value)}>
                <option value="all">All Karigars</option>
                {karigars.map((k) => (
                  <option key={k.id} value={k.id}>{k.name}</option>
                ))}
              </select>
              <input className="input" type="date" style={{ width: 165 }} value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
          </div>

          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>TX No</th>
                  <th>Barcode</th>
                  <th>Type</th>
                  <th>Karigar</th>
                  <th>Condition / Stage</th>
                  <th className="text-right">Issue Wt</th>
                  <th className="text-right">Return Wt</th>
                  <th className="text-right">Loss</th>
                  <th className="text-right">Labour</th>
                  <th>Time</th>
                  <th className="text-right">Slip</th>
                </tr>
              </thead>
              <tbody>
                {txs.length === 0 ? (
                  <tr>
                    <td colSpan={11} className="empty-state">No transactions match your filter.</td>
                  </tr>
                ) : (
                  txs.map((t) => (
                    <tr key={t.id}>
                      <td className="mono">{t.txNo}</td>
                      <td className="mono" style={{ fontWeight: 700, color: 'var(--primary)' }}>{t.barcode}</td>
                      <td><TxTypeBadge type={t.type} /></td>
                      <td style={{ fontWeight: 600 }}>{t.karigarName}</td>
                      <td>
                        {t.type === 'jama' ? (
                          <ConditionBadge condition={t.returnCondition || 'ok'} />
                        ) : (
                          <span>{t.stage}</span>
                        )}
                      </td>
                      <td className="text-right mono">{formatCarat(t.issueWeight)}</td>
                      <td className="text-right mono">{t.jamaWeight != null ? formatCarat(t.jamaWeight) : '—'}</td>
                      <td className="text-right mono" style={{ color: t.weightLoss > 0 ? '#b45309' : 'var(--text-muted)' }}>
                        {t.type === 'jama' ? `${formatCarat(t.weightLoss)} ct` : '—'}
                      </td>
                      <td className="text-right mono">
                        {t.type === 'jama' ? `₹${Number(t.labourAmount || 0).toFixed(0)}` : '—'}
                      </td>
                      <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>{formatDateTime(t.createdAt)}</td>
                      <td className="text-right">
                        {t.type === 'jama' ? (
                          <button className="btn btn-outline btn-sm" onClick={() => openReceipt(t.id)}>
                            <Receipt size={13} />
                            Slip
                          </button>
                        ) : (
                          '—'
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {receipt && <JamaReceiptModal receipt={receipt} onClose={() => setReceipt(null)} />}
    </>
  );
}
