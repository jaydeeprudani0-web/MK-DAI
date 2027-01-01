import React, { useEffect, useState, useCallback } from 'react';
import { IndianRupee, Download, Printer, RefreshCw, Gem, Scale, Store } from 'lucide-react';
import { apiRequest, formatCarat, formatINR, formatDateTime, downloadCsv } from '../api.js';

function getCurrentMonthStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export default function AdminVepariBilling({ addToast }) {
  const [data, setData] = useState({ rows: [], totals: {}, packets: [] });
  const [veparis, setVeparis] = useState([]);
  const [month, setMonth] = useState(getCurrentMonthStr());
  const [vepariId, setVepariId] = useState('all');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (month && month !== 'all') qs.set('month', month);
      else qs.set('month', 'all');
      if (vepariId && vepariId !== 'all') qs.set('vepariId', vepariId);

      const [bRes, vRes] = await Promise.all([
        apiRequest(`/api/admin/reports/vepari-billing?${qs.toString()}`, { portal: 'admin' }),
        apiRequest('/api/veparis', { portal: 'admin' }),
      ]);
      setData(bRes);
      setVeparis(vRes.veparis || []);
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [month, vepariId, addToast]);

  useEffect(() => {
    load();
  }, [load]);

  const t = data.totals || {};

  function exportCsv() {
    downloadCsv(
      `mk-diamond-vepari-billing-${month || 'all'}.csv`,
      ['Vepari', 'City', 'Phone', 'Packets', 'Pieces', 'Rough Wt (ct)', 'Avg Bhav (INR/ct)', 'Monthly Levana Paisa (INR)'],
      (data.rows || []).map((r) => [
        r.vepariName,
        r.city,
        r.phone,
        r.packetCount,
        r.totalPieces,
        r.totalRoughWeight,
        r.avgRate,
        r.totalVepariAmount,
      ])
    );
  }

  return (
    <>
      <div className="admin-topbar">
        <div>
          <h1 style={{ margin: 0, fontSize: 19, fontWeight: 800 }}>
            Vepari Monthly Billing (Ketla Paisa Levana)
          </h1>
          <p style={{ margin: 0, fontSize: 12.5, color: 'var(--text-muted)' }}>
            Darek Vepari na hira na bhav pramane monthly bill calculation (Rough Weight &times; Vepari Bhav).
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button className="btn btn-outline btn-sm" onClick={load} disabled={loading}>
            <RefreshCw size={14} /> Refresh
          </button>
          <button className="btn btn-outline btn-sm" onClick={() => window.print()}>
            <Printer size={14} /> Print
          </button>
          <button className="btn btn-primary btn-sm" onClick={exportCsv}>
            <Download size={14} /> Export CSV
          </button>
        </div>
      </div>

      <div className="admin-page">
        {/* Month & Vepari Filter */}
        <div className="card">
          <div className="card-body" style={{ padding: '14px 20px' }}>
            <div className="filters-row" style={{ gap: 12 }}>
              <button
                type="button"
                className={`btn btn-sm ${month === getCurrentMonthStr() ? 'btn-primary' : 'btn-outline'}`}
                onClick={() => setMonth(getCurrentMonthStr())}
              >
                This Month
              </button>
              <button
                type="button"
                className={`btn btn-sm ${month === 'all' ? 'btn-primary' : 'btn-outline'}`}
                onClick={() => setMonth('all')}
              >
                All Time
              </button>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)' }}>Select Month:</span>
                <input
                  className="input"
                  type="month"
                  style={{ width: 170 }}
                  value={month === 'all' ? '' : month}
                  onChange={(e) => setMonth(e.target.value || 'all')}
                />
              </div>
              <select
                className="select"
                style={{ width: 220 }}
                value={vepariId}
                onChange={(e) => setVepariId(e.target.value)}
              >
                <option value="all">All Veparis</option>
                {veparis.map((v) => (
                  <option key={v.id} value={v.id}>{v.name}</option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Summary KPIs */}
        <div className="kpi-grid">
          <div className="kpi-card">
            <div>
              <div className="kpi-label">Monthly Levana Paisa (Total)</div>
              <div className="kpi-value mono" style={{ fontSize: 23, color: '#1d4ed8' }}>
                {formatINR(t.totalVepariAmount || 0)}
              </div>
              <div className="kpi-sub">
                {month === 'all' ? 'All Time' : `Month: ${month}`}
              </div>
            </div>
            <div className="kpi-icon" style={{ background: 'var(--primary-soft)', color: 'var(--primary)' }}>
              <IndianRupee size={20} />
            </div>
          </div>

          <div className="kpi-card">
            <div>
              <div className="kpi-label">Total Packets</div>
              <div className="kpi-value">{t.packetCount ?? 0}</div>
              <div className="kpi-sub mono">{t.totalPieces ?? 0} pieces</div>
            </div>
            <div className="kpi-icon" style={{ background: 'var(--indigo-soft)', color: 'var(--indigo)' }}>
              <Gem size={20} />
            </div>
          </div>

          <div className="kpi-card">
            <div>
              <div className="kpi-label">Total Rough Weight</div>
              <div className="kpi-value mono" style={{ fontSize: 22 }}>
                {formatCarat(t.totalRoughWeight)} ct
              </div>
              <div className="kpi-sub">Expected: {formatCarat(t.totalExpectedWeight)} ct</div>
            </div>
            <div className="kpi-icon" style={{ background: 'var(--amber-soft)', color: 'var(--amber)' }}>
              <Scale size={20} />
            </div>
          </div>

          <div className="kpi-card">
            <div>
              <div className="kpi-label">Average Vepari Bhav</div>
              <div className="kpi-value mono" style={{ fontSize: 22, color: '#047857' }}>
                {formatINR(t.avgRate || 0, 0)}/ct
              </div>
              <div className="kpi-sub">Active Veparis: {(data.rows || []).length}</div>
            </div>
            <div className="kpi-icon" style={{ background: 'var(--emerald-soft)', color: 'var(--emerald)' }}>
              <Store size={20} />
            </div>
          </div>
        </div>

        {/* Vepari Monthly Summary Table */}
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">
              <Store size={18} color="#1d4ed8" />
              Vepari-Wise Monthly Hisab
            </h2>
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Vepari Name</th>
                  <th>City / Phone</th>
                  <th className="text-right">Packets</th>
                  <th className="text-right">Pieces</th>
                  <th className="text-right">Rough Wt (ct)</th>
                  <th className="text-right">Avg Bhav (₹/ct)</th>
                  <th className="text-right">Levana Paisa (₹)</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={7} className="empty-state">Loading billing...</td>
                  </tr>
                ) : (data.rows || []).length === 0 ? (
                  <tr>
                    <td colSpan={7} className="empty-state">No Vepari billing data for this month.</td>
                  </tr>
                ) : (
                  (data.rows || []).map((r) => (
                    <tr key={r.vepariId}>
                      <td style={{ fontWeight: 700 }}>{r.vepariName}</td>
                      <td style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                        {r.city || '—'}{r.phone ? ` • ${r.phone}` : ''}
                      </td>
                      <td className="text-right mono" style={{ fontWeight: 700 }}>{r.packetCount}</td>
                      <td className="text-right mono">{r.totalPieces}</td>
                      <td className="text-right mono">{formatCarat(r.totalRoughWeight)}</td>
                      <td className="text-right mono">{formatINR(r.avgRate, 0)}/ct</td>
                      <td className="text-right mono" style={{ fontWeight: 800, fontSize: 15, color: '#1d4ed8' }}>
                        {formatINR(r.totalVepariAmount)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              {!loading && (data.rows || []).length > 0 && (
                <tfoot>
                  <tr style={{ background: '#f1f5f9', fontWeight: 800 }}>
                    <td colSpan={2}>GRAND TOTAL</td>
                    <td className="text-right mono">{t.packetCount}</td>
                    <td className="text-right mono">{t.totalPieces}</td>
                    <td className="text-right mono">{formatCarat(t.totalRoughWeight)}</td>
                    <td className="text-right mono">{formatINR(t.avgRate, 0)}/ct</td>
                    <td className="text-right mono" style={{ color: '#1d4ed8', fontSize: 15 }}>
                      {formatINR(t.totalVepariAmount)}
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>

        {/* Packet-Wise Breakdown */}
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Packet-Wise Bhav &amp; Bill Details ({(data.packets || []).length})</h2>
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Barcode</th>
                  <th>Vepari</th>
                  <th>Kapan No</th>
                  <th>Cut / Shape</th>
                  <th className="text-right">Rough Wt (ct)</th>
                  <th className="text-right">Bhav (₹/ct)</th>
                  <th className="text-right">Total Bill (₹)</th>
                  <th>Date</th>
                </tr>
              </thead>
              <tbody>
                {(data.packets || []).length === 0 ? (
                  <tr>
                    <td colSpan={8} className="empty-state">No packets found in this month.</td>
                  </tr>
                ) : (
                  (data.packets || []).map((p) => (
                    <tr key={p.id}>
                      <td className="mono" style={{ fontWeight: 700, color: 'var(--primary)' }}>{p.barcode}</td>
                      <td style={{ fontWeight: 600 }}>{p.vepariName}</td>
                      <td>{p.kapanNo}</td>
                      <td>{p.shape}</td>
                      <td className="text-right mono">{formatCarat(p.roughWeight)}</td>
                      <td className="text-right mono">{formatINR(p.vepariRate || 0, 0)}/ct</td>
                      <td className="text-right mono" style={{ fontWeight: 700, color: '#1d4ed8' }}>
                        {formatINR(p.vepariAmount || 0)}
                      </td>
                      <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>{formatDateTime(p.createdAt)}</td>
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
