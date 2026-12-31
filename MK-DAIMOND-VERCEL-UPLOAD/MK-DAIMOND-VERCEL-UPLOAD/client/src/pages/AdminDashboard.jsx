import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Gem, Users, Scale, ArrowDownLeft, RefreshCw, Plus, Calculator, IndianRupee } from 'lucide-react';
import {
  apiRequest,
  formatCarat,
  formatDateTime,
  formatINR,
  calculateMajuri,
  DEFAULT_MAJURI_SLABS,
} from '../api.js';
import { TxTypeBadge } from '../components/StatusBadge.jsx';

export default function AdminDashboard({ majuriSlabs = DEFAULT_MAJURI_SLABS, veparis = [], addToast }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [calcWeight, setCalcWeight] = useState('');
  const [calcVepariId, setCalcVepariId] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest('/api/admin/dashboard', { portal: 'admin' });
      setData(res);
      if (res.veparis?.length > 0 && !calcVepariId) {
        setCalcVepariId(res.veparis[0].id);
      }
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [addToast, calcVepariId]);

  useEffect(() => {
    load();
  }, [load]);

  const m = data?.metrics || {};
  const maxStage = Math.max(1, ...(data?.stageCounts || []).map((s) => s.count));
  const vepariList = data?.veparis?.length > 0 ? data.veparis : veparis;
  const selectedCalcVepari =
    vepariList.find((v) => v.id === calcVepariId) || vepariList[0] || null;
  const activeSlabs =
    selectedCalcVepari?.majuriSlabs?.length > 0
      ? selectedCalcVepari.majuriSlabs
      : data?.majuriSlabs || majuriSlabs || DEFAULT_MAJURI_SLABS;
  const calcResult = calculateMajuri(calcWeight, activeSlabs);

  return (
    <>
      <div className="admin-topbar">
        <div>
          <h1 style={{ margin: 0, fontSize: 19, fontWeight: 800 }}>Owner Dashboard</h1>
          <p style={{ margin: 0, fontSize: 12.5, color: 'var(--text-muted)' }}>
            Live MD Diamond stock, karigar holdings, weight loss &amp; daily jama summary.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button className="btn btn-outline btn-sm" onClick={load} disabled={loading}>
            <RefreshCw size={14} />
            Refresh
          </button>
          <Link to="/admin/diamonds" className="btn btn-primary btn-sm">
            <Plus size={14} />
            Manage Packets
          </Link>
        </div>
      </div>

      <div className="admin-page">
        <div className="kpi-grid">
          <div className="kpi-card">
            <div>
              <div className="kpi-label">Total Diamond Packets</div>
              <div className="kpi-value">{m.totalPackets ?? '—'}</div>
              <div className="kpi-sub">
                Stock: {m.inStockCount ?? 0} &bull; Done: {m.completedCount ?? 0}
                {(m.damagedCount || 0) + (m.rejectedCount || 0) > 0
                  ? ` • Hold/Rej: ${(m.damagedCount || 0) + (m.rejectedCount || 0)}`
                  : ''}
              </div>
            </div>
            <div className="kpi-icon" style={{ background: 'var(--primary-soft)', color: 'var(--primary)' }}>
              <Gem size={20} />
            </div>
          </div>

          <div className="kpi-card">
            <div>
              <div className="kpi-label">With Karigars (Pending)</div>
              <div className="kpi-value">{m.withKarigarCount ?? '—'}</div>
              <div className="kpi-sub mono">
                {formatCarat(m.withKarigarCarats)} ct{(m.withHphtCount || 0) > 0 ? ` • HPHT: ${m.withHphtCount}` : ''}
              </div>
            </div>
            <div className="kpi-icon" style={{ background: 'var(--amber-soft)', color: 'var(--amber)' }}>
              <Users size={20} />
            </div>
          </div>

          <div className="kpi-card">
            <div>
              <div className="kpi-label">Total Weight (Expected)</div>
              <div className="kpi-value mono" style={{ fontSize: 23 }}>
                {formatCarat(m.totalExpectedCarats ?? m.totalCurrentCarats)}
              </div>
              <div className="kpi-sub">Rough: {formatCarat(m.totalRoughCarats)} ct</div>
            </div>
            <div className="kpi-icon" style={{ background: 'var(--indigo-soft)', color: 'var(--indigo)' }}>
              <Scale size={20} />
            </div>
          </div>

          <div className="kpi-card">
            <div>
              <div className="kpi-label">Est. Total Majuri (All Pkts)</div>
              <div className="kpi-value mono" style={{ fontSize: 22, color: '#047857' }}>
                {formatINR(m.totalEstimatedMajuri || 0, 0)}
              </div>
              <div className="kpi-sub">
                Today Jama: {m.todayJamaCount ?? 0} &bull; Loss: {m.avgLossPercent ?? 0}%
              </div>
            </div>
            <div className="kpi-icon" style={{ background: 'var(--emerald-soft)', color: 'var(--emerald)' }}>
              <IndianRupee size={20} />
            </div>
          </div>
        </div>

        {/* Live Karigar Majuri Calculator (Kachu Vajan -> Indian Rs) */}
        <section className="card" style={{ borderColor: '#a7f3d0', overflow: 'hidden' }}>
          <div
            className="card-header"
            style={{ background: 'linear-gradient(135deg, #ecfdf5 0%, #eff6ff 100%)', flexWrap: 'wrap' }}
          >
            <div>
              <h2 className="card-title" style={{ color: '#065f46' }}>
                <Calculator size={18} color="#059669" />
                Karigar Majuri Calculator (Kachu Vajan &rarr; Indian ₹)
              </h2>
              <p className="card-subtitle">
                Kachu vajan (Rough Weight ct) nakho — carat slab pramane automatic majuri Indian Rupees ma dekhase.
              </p>
            </div>
            <Link to="/admin/settings" className="btn btn-outline btn-sm">
              Edit Rate Slabs
            </Link>
          </div>
          <div className="card-body">
            <div className="op-grid" style={{ gridTemplateColumns: '1fr 1.15fr', alignItems: 'stretch' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14, justifyContent: 'center' }}>
                <div className="field">
                  <label>Select Vepari / Party</label>
                  <select
                    className="select"
                    value={selectedCalcVepari?.id || ''}
                    onChange={(e) => setCalcVepariId(e.target.value)}
                  >
                    {vepariList.length === 0 ? (
                      <option value="">MD Diamond (Default)</option>
                    ) : (
                      vepariList.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.name}{v.city ? ` (${v.city})` : ''}
                        </option>
                      ))
                    )}
                  </select>
                </div>
                <div className="field">
                  <label>Kachu Vajan / Rough Weight (Carat) Nakho</label>
                  <input
                    className="input mono"
                    type="number"
                    step="0.001"
                    min="0"
                    placeholder="e.g. 1.50, 2.75, 5.20, 9.50..."
                    value={calcWeight}
                    onChange={(e) => setCalcWeight(e.target.value)}
                    style={{ height: 48, fontSize: 18, fontWeight: 700 }}
                  />
                </div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {['1.25', '2.50', '4.50', '7.00', '10.00'].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      className="btn btn-outline btn-sm mono"
                      onClick={() => setCalcWeight(preset)}
                    >
                      {preset} ct
                    </button>
                  ))}
                </div>

                <div
                  style={{
                    padding: '16px 18px',
                    borderRadius: 12,
                    background: Number(calcWeight) > 0 ? '#065f46' : 'var(--surface-alt)',
                    color: Number(calcWeight) > 0 ? '#fff' : 'var(--text-secondary)',
                    border: Number(calcWeight) > 0 ? 'none' : '1px dashed var(--border-strong)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    flexWrap: 'wrap',
                  }}
                >
                  <div>
                    <div style={{ fontSize: 11.5, opacity: 0.85, fontWeight: 600, textTransform: 'uppercase' }}>
                      {Number(calcWeight) > 0 ? `Slab: ${calcResult.slabLabel}` : 'Enter rough weight above'}
                    </div>
                    <div style={{ fontSize: 13, marginTop: 3 }}>
                      {Number(calcWeight) > 0
                        ? `${Number(calcWeight).toFixed(3)} ct × ${formatINR(calcResult.ratePerCarat, 0)} / ct`
                        : 'Example: 2.50 ct × ₹900 = ₹2,250'}
                    </div>
                  </div>
                  <div className="mono" style={{ fontSize: 28, fontWeight: 800 }}>
                    {Number(calcWeight) > 0 ? formatINR(calcResult.totalMajuri) : '₹0'}
                  </div>
                </div>
              </div>

              <div className="table-wrap" style={{ border: '1px solid var(--border)', borderRadius: 10 }}>
                <table className="table">
                  <thead>
                    <tr>
                      <th>Carat Slab (Kachu Vajan)</th>
                      <th className="text-right">Rate / Carat (₹)</th>
                      <th className="text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeSlabs.map((slab) => {
                      const isActive =
                        Number(calcWeight) > 0 &&
                        calcResult.ratePerCarat === Number(slab.ratePerCarat) &&
                        ((slab.maxCarat === null && Number(calcWeight) >= Number(slab.minCarat)) ||
                          (slab.maxCarat !== null &&
                            Number(calcWeight) >= Number(slab.minCarat) - 1e-6 &&
                            Number(calcWeight) <= Number(slab.maxCarat) + 1e-6) ||
                          (calcResult.belowMin && slab.id === activeSlabs[0].id));
                      return (
                        <tr
                          key={slab.id}
                          style={{
                            background: isActive ? '#ecfdf5' : undefined,
                            fontWeight: isActive ? 700 : 500,
                          }}
                        >
                          <td className="mono">{slab.label}</td>
                          <td className="text-right mono" style={{ fontWeight: 700, color: '#047857' }}>
                            {formatINR(slab.ratePerCarat, 0)} / ct
                          </td>
                          <td className="text-right">
                            {isActive ? (
                              <span className="badge badge-completed">Matched</span>
                            ) : (
                              <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </section>

        <div className="op-grid" style={{ gridTemplateColumns: '1.25fr 1fr' }}>
          {/* Karigar Pending Summary */}
          <div className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">Karigar Pending &amp; Jama Summary</h2>
                <p className="card-subtitle">Active diamond holdings per karigar</p>
              </div>
              <Link to="/admin/karigars" className="btn btn-outline btn-sm">
                View All
              </Link>
            </div>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Karigar</th>
                    <th>Dept</th>
                    <th className="text-right">Pending Pkt</th>
                    <th className="text-right">Pending Wt</th>
                    <th className="text-right">Total Jama</th>
                  </tr>
                </thead>
                <tbody>
                  {(data?.karigarSummary || []).map((k) => (
                    <tr key={k.id}>
                      <td>
                        <div style={{ fontWeight: 700 }}>{k.name}</div>
                        <div className="mono" style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                          {k.code}
                        </div>
                      </td>
                      <td>{k.department}</td>
                      <td className="text-right mono" style={{ fontWeight: 700, color: k.pendingCount > 0 ? '#b45309' : 'var(--text-muted)' }}>
                        {k.pendingCount}
                      </td>
                      <td className="text-right mono">{formatCarat(k.pendingWeight)} ct</td>
                      <td className="text-right mono">{k.totalJamaCount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Stage Breakdown */}
          <div className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">Packets by Process Stage</h2>
                <p className="card-subtitle">Factory workflow distribution</p>
              </div>
            </div>
            <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {(data?.stageCounts || []).map((s) => (
                <div key={s.stage}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>
                    <span>{s.stage}</span>
                    <span className="mono">{s.count} pkt</span>
                  </div>
                  <div style={{ height: 9, background: '#e2e8f0', borderRadius: 999, overflow: 'hidden' }}>
                    <div
                      style={{
                        height: '100%',
                        width: `${(s.count / maxStage) * 100}%`,
                        background: 'linear-gradient(90deg, #1d4ed8, #0ea5e9)',
                        borderRadius: 999,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Recent Transactions */}
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Latest Transactions</h2>
            <Link to="/admin/transactions" className="btn btn-outline btn-sm">
              Full Ledger
            </Link>
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>TX</th>
                  <th>Barcode</th>
                  <th>Type</th>
                  <th>Karigar</th>
                  <th className="text-right">Issue Wt</th>
                  <th className="text-right">Jama Wt</th>
                  <th className="text-right">Loss</th>
                  <th>Operator</th>
                  <th>Time</th>
                </tr>
              </thead>
              <tbody>
                {(data?.recentTransactions || []).map((t) => (
                  <tr key={t.id}>
                    <td className="mono">{t.txNo}</td>
                    <td className="mono" style={{ fontWeight: 700 }}>{t.barcode}</td>
                    <td><TxTypeBadge type={t.type} /></td>
                    <td>{t.karigarName}</td>
                    <td className="text-right mono">{formatCarat(t.issueWeight)}</td>
                    <td className="text-right mono">{t.jamaWeight != null ? formatCarat(t.jamaWeight) : '—'}</td>
                    <td className="text-right mono">{t.type === 'jama' ? formatCarat(t.weightLoss) : '—'}</td>
                    <td style={{ fontSize: 12 }}>{t.operatorName}</td>
                    <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>{formatDateTime(t.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </>
  );
}
