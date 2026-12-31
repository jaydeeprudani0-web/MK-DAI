import React, { useEffect, useState, useCallback } from 'react';
import { BarChart3, Download, Printer, RefreshCw, Gem, Scale, IndianRupee, TrendingDown } from 'lucide-react';
import { apiRequest, formatCarat, formatINR, formatDateTime, downloadCsv } from '../api.js';
import { ConditionBadge } from '../components/StatusBadge.jsx';

function getTodayStr() {
  return new Date().toISOString().slice(0, 10);
}

function getMonthStartStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
}

export default function AdminReports({ addToast }) {
  const [report, setReport] = useState({ rows: [], totals: {}, recentCompleted: [] });
  const [karigars, setKarigars] = useState([]);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [karigarId, setKarigarId] = useState('all');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (from) qs.set('from', from);
      if (to) qs.set('to', to);
      if (karigarId !== 'all') qs.set('karigarId', karigarId);
      const [rRes, kRes] = await Promise.all([
        apiRequest(`/api/admin/reports/karigars?${qs.toString()}`, { portal: 'admin' }),
        apiRequest('/api/karigars', { portal: 'admin' }),
      ]);
      setReport(rRes);
      setKarigars(kRes.karigars || []);
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [from, to, karigarId, addToast]);

  useEffect(() => {
    load();
  }, [load]);

  const t = report.totals || {};
  const maxMade = Math.max(1, ...(report.rows || []).map((r) => r.totalDiamondsMade || 0));

  function exportCsv() {
    downloadCsv(
      `md-diamond-karigar-report-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        'Code',
        'Karigar Name',
        'Dept',
        'Hira Banavya (Pkts)',
        'Total Pieces',
        'OK',
        'Rework',
        'Damaged',
        'Rejected',
        'Issue Wt (ct)',
        'Return Wt (ct)',
        'Loss (ct)',
        'Loss (%)',
        'Total Majuri (INR)',
        'Pending Pkts',
      ],
      (report.rows || []).map((r) => [
        r.karigarCode,
        r.karigarName,
        r.department,
        r.totalDiamondsMade,
        r.totalPiecesMade,
        r.okCount,
        r.reworkCount,
        r.damagedCount,
        r.rejectedCount,
        r.totalIssueWeight,
        r.totalReturnWeight,
        r.totalLossWeight,
        r.lossPercent,
        r.totalLabourAmount,
        r.pendingCount,
      ])
    );
  }

  return (
    <>
      <div className="admin-topbar">
        <div>
          <h1 style={{ margin: 0, fontSize: 19, fontWeight: 800 }}>
            Karigar Production Reports (Ketla Hira Banavya)
          </h1>
          <p style={{ margin: 0, fontSize: 12.5, color: 'var(--text-muted)' }}>
            Darek karigar e ketla hira jama karya, ketla pcs banavya, weight loss, ane total majuri (₹).
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button className="btn btn-outline btn-sm" onClick={load} disabled={loading}>
            <RefreshCw size={14} />
            Refresh
          </button>
          <button className="btn btn-outline btn-sm" onClick={() => window.print()}>
            <Printer size={14} />
            Print
          </button>
          <button className="btn btn-primary btn-sm" onClick={exportCsv}>
            <Download size={14} />
            Export CSV
          </button>
        </div>
      </div>

      <div className="admin-page">
        {/* Filter Bar */}
        <div className="card">
          <div className="card-body" style={{ padding: '14px 20px' }}>
            <div className="filters-row" style={{ gap: 12 }}>
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  type="button"
                  className={`btn btn-sm ${!from && !to ? 'btn-primary' : 'btn-outline'}`}
                  onClick={() => {
                    setFrom('');
                    setTo('');
                  }}
                >
                  All Time
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${from === getTodayStr() && to === getTodayStr() ? 'btn-primary' : 'btn-outline'}`}
                  onClick={() => {
                    const today = getTodayStr();
                    setFrom(today);
                    setTo(today);
                  }}
                >
                  Today
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${from === getMonthStartStr() && to === getTodayStr() ? 'btn-primary' : 'btn-outline'}`}
                  onClick={() => {
                    setFrom(getMonthStartStr());
                    setTo(getTodayStr());
                  }}
                >
                  This Month
                </button>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)' }}>From:</span>
                <input className="input" type="date" style={{ width: 155 }} value={from} onChange={(e) => setFrom(e.target.value)} />
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)' }}>To:</span>
                <input className="input" type="date" style={{ width: 155 }} value={to} onChange={(e) => setTo(e.target.value)} />
              </div>
              <select
                className="select"
                style={{ width: 210 }}
                value={karigarId}
                onChange={(e) => setKarigarId(e.target.value)}
              >
                <option value="all">All Karigars</option>
                {karigars.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.code} — {k.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* KPI Totals */}
        <div className="kpi-grid">
          <div className="kpi-card">
            <div>
              <div className="kpi-label">Total Hira Banavya</div>
              <div className="kpi-value">{t.totalDiamondsMade ?? 0}</div>
              <div className="kpi-sub mono">{t.totalPiecesMade ?? 0} total pieces</div>
            </div>
            <div className="kpi-icon" style={{ background: 'var(--primary-soft)', color: 'var(--primary)' }}>
              <Gem size={20} />
            </div>
          </div>

          <div className="kpi-card">
            <div>
              <div className="kpi-label">Total Return Weight</div>
              <div className="kpi-value mono" style={{ fontSize: 22 }}>
                {formatCarat(t.totalReturnWeight)} ct
              </div>
              <div className="kpi-sub">Issued: {formatCarat(t.totalIssueWeight)} ct</div>
            </div>
            <div className="kpi-icon" style={{ background: 'var(--indigo-soft)', color: 'var(--indigo)' }}>
              <Scale size={20} />
            </div>
          </div>

          <div className="kpi-card">
            <div>
              <div className="kpi-label">Total Weight Loss</div>
              <div className="kpi-value mono" style={{ fontSize: 22, color: '#b45309' }}>
                {formatCarat(t.totalLossWeight)} ct
              </div>
              <div className="kpi-sub">Avg Loss: {t.lossPercent ?? 0}%</div>
            </div>
            <div className="kpi-icon" style={{ background: 'var(--amber-soft)', color: 'var(--amber)' }}>
              <TrendingDown size={20} />
            </div>
          </div>

          <div className="kpi-card">
            <div>
              <div className="kpi-label">Total Karigar Majuri</div>
              <div className="kpi-value mono" style={{ fontSize: 22, color: '#047857' }}>
                {formatINR(t.totalLabourAmount || 0, 0)}
              </div>
              <div className="kpi-sub">Pending With Karigars: {t.pendingCount ?? 0} pkt</div>
            </div>
            <div className="kpi-icon" style={{ background: 'var(--emerald-soft)', color: 'var(--emerald)' }}>
              <IndianRupee size={20} />
            </div>
          </div>
        </div>

        {/* Main Karigar Production Summary Table */}
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">
              <BarChart3 size={18} color="#1d4ed8" />
              Karigar-Wise Diamond Production Summary
            </h2>
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Karigar</th>
                  <th>Dept</th>
                  <th className="text-right">Hira Banavya (Pkt)</th>
                  <th className="text-right">Pieces</th>
                  <th style={{ minWidth: 130 }}>Progress</th>
                  <th>OK / Rewk / Dmg / Rej</th>
                  <th className="text-right">Return Wt</th>
                  <th className="text-right">Loss (ct)</th>
                  <th className="text-right">Total Majuri (₹)</th>
                  <th className="text-right">Pending</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={10} className="empty-state">Loading report...</td>
                  </tr>
                ) : (report.rows || []).length === 0 ? (
                  <tr>
                    <td colSpan={10} className="empty-state">No records found for this filter.</td>
                  </tr>
                ) : (
                  (report.rows || []).map((r) => (
                    <tr key={r.karigarId}>
                      <td>
                        <div style={{ fontWeight: 700 }}>{r.karigarName}</div>
                        <div className="mono" style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                          {r.karigarCode}
                        </div>
                      </td>
                      <td>{r.department}</td>
                      <td className="text-right mono" style={{ fontWeight: 800, fontSize: 15, color: 'var(--primary)' }}>
                        {r.totalDiamondsMade}
                      </td>
                      <td className="text-right mono">{r.totalPiecesMade}</td>
                      <td>
                        <div style={{ height: 8, background: '#e2e8f0', borderRadius: 999, overflow: 'hidden' }}>
                          <div
                            style={{
                              height: '100%',
                              width: `${(r.totalDiamondsMade / maxMade) * 100}%`,
                              background: 'linear-gradient(90deg, #059669, #10b981)',
                              borderRadius: 999,
                            }}
                          />
                        </div>
                      </td>
                      <td className="mono" style={{ fontSize: 12 }}>
                        <span style={{ color: '#047857', fontWeight: 700 }}>{r.okCount}</span> /{' '}
                        <span style={{ color: '#b45309' }}>{r.reworkCount}</span> /{' '}
                        <span style={{ color: '#dc2626' }}>{r.damagedCount}</span> /{' '}
                        <span style={{ color: '#991b1b' }}>{r.rejectedCount}</span>
                      </td>
                      <td className="text-right mono">{formatCarat(r.totalReturnWeight)}</td>
                      <td className="text-right mono" style={{ color: r.totalLossWeight > 0 ? '#b45309' : 'var(--text-muted)' }}>
                        {formatCarat(r.totalLossWeight)} ({r.lossPercent}%)
                      </td>
                      <td className="text-right mono" style={{ fontWeight: 800, color: '#047857' }}>
                        {formatINR(r.totalLabourAmount)}
                      </td>
                      <td className="text-right mono" style={{ fontWeight: 700, color: r.pendingCount > 0 ? '#b45309' : 'var(--text-muted)' }}>
                        {r.pendingCount}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              {!loading && (report.rows || []).length > 0 && (
                <tfoot>
                  <tr style={{ background: '#f1f5f9', fontWeight: 800 }}>
                    <td colSpan={2}>GRAND TOTAL</td>
                    <td className="text-right mono" style={{ color: 'var(--primary)' }}>{t.totalDiamondsMade}</td>
                    <td className="text-right mono">{t.totalPiecesMade}</td>
                    <td />
                    <td className="mono" style={{ fontSize: 12 }}>
                      {t.okCount} / {t.reworkCount} / {t.damagedCount} / {t.rejectedCount}
                    </td>
                    <td className="text-right mono">{formatCarat(t.totalReturnWeight)}</td>
                    <td className="text-right mono">{formatCarat(t.totalLossWeight)} ({t.lossPercent}%)</td>
                    <td className="text-right mono" style={{ color: '#047857' }}>{formatINR(t.totalLabourAmount)}</td>
                    <td className="text-right mono">{t.pendingCount}</td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>

        {/* Detailed Return Jama Entries in Selected Period */}
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Completed / Return Jama Details ({(report.recentCompleted || []).length})</h2>
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>TX</th>
                  <th>Barcode</th>
                  <th>Karigar</th>
                  <th>Condition</th>
                  <th className="text-right">Pieces</th>
                  <th className="text-right">Return Wt</th>
                  <th className="text-right">Loss</th>
                  <th className="text-right">Majuri (₹)</th>
                  <th>Date &amp; Time</th>
                </tr>
              </thead>
              <tbody>
                {(report.recentCompleted || []).length === 0 ? (
                  <tr>
                    <td colSpan={9} className="empty-state">No Return Jama entries in this date range.</td>
                  </tr>
                ) : (
                  (report.recentCompleted || []).map((tx) => (
                    <tr key={tx.id}>
                      <td className="mono">{tx.txNo}</td>
                      <td className="mono" style={{ fontWeight: 700, color: 'var(--primary)' }}>{tx.barcode}</td>
                      <td style={{ fontWeight: 600 }}>{tx.karigarName}</td>
                      <td><ConditionBadge condition={tx.returnCondition || 'ok'} /></td>
                      <td className="text-right mono">{tx.pieces || 1}</td>
                      <td className="text-right mono">{formatCarat(tx.jamaWeight)}</td>
                      <td className="text-right mono">{formatCarat(tx.weightLoss)}</td>
                      <td className="text-right mono" style={{ fontWeight: 700, color: '#047857' }}>
                        {formatINR(tx.labourAmount || 0)}
                      </td>
                      <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>{formatDateTime(tx.createdAt)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </>
  );
}
