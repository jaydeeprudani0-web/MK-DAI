import React, { useEffect, useState, useCallback } from 'react';
import { Plus, Search, Printer, Pencil, Trash2, Download } from 'lucide-react';
import { apiRequest, formatCarat, formatINR, calculateMajuri, DEFAULT_MAJURI_SLABS, downloadCsv } from '../api.js';
import { StatusBadge } from '../components/StatusBadge.jsx';
import LabelPrintModal from '../components/LabelPrintModal.jsx';
import NewDiamondModal from '../components/NewDiamondModal.jsx';

export default function AdminDiamonds({
  companyName,
  companyPhone = '9033718186',
  majuriSlabs = DEFAULT_MAJURI_SLABS,
  veparis = [],
  shapes = [],
  onVepariAdded,
  addToast,
}) {
  const [diamonds, setDiamonds] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);

  const [showModal, setShowModal] = useState(false);
  const [editItem, setEditItem] = useState(null);
  const [printItem, setPrintItem] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set('search', search.trim());
      if (statusFilter !== 'all') qs.set('status', statusFilter);
      const res = await apiRequest(`/api/diamonds?${qs.toString()}`, { portal: 'admin' });
      setDiamonds(res.diamonds || []);
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, addToast]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleDelete(d) {
    if (!window.confirm(`Delete diamond packet ${d.barcode}?`)) return;
    try {
      await apiRequest(`/api/diamonds/${d.id}`, { method: 'DELETE', portal: 'admin' });
      addToast(`Deleted ${d.barcode}`, 'success');
      load();
    } catch (err) {
      addToast(err.message, 'error');
    }
  }

  function exportCsv() {
    downloadCsv(
      `md-diamond-packets-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Barcode', 'Vepari', 'Kapan', 'Lot', 'Jangad', 'Shape', 'Rough Wt', 'Expected Wt', 'Pcs', 'Color', 'Clarity', 'Cut', 'Majuri Rate/ct (INR)', 'Est Majuri (INR)', 'Stage', 'Status', 'Karigar'],
      diamonds.map((d) => {
        const mj = calculateMajuri(d.roughWeight, majuriSlabs);
        return [
          d.barcode,
          d.vepariName || '',
          d.kapanNo,
          d.lotNo,
          d.jangadNo,
          d.shape,
          d.roughWeight,
          d.expectedWeight ?? d.currentWeight,
          d.pieces,
          d.color,
          d.clarity,
          d.cut,
          d.majuriRatePerCarat ?? mj.ratePerCarat,
          d.estimatedMajuri ?? mj.totalMajuri,
          d.stage,
          d.status,
          d.assignedKarigarName || '',
        ];
      })
    );
  }

  return (
    <>
      <div className="admin-topbar">
        <div>
          <h1 style={{ margin: 0, fontSize: 19, fontWeight: 800 }}>Diamond Packets &amp; Barcodes</h1>
          <p style={{ margin: 0, fontSize: 12.5, color: 'var(--text-muted)' }}>
            Create new packets with auto-generated CODE128 barcodes and print labels.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button className="btn btn-outline btn-sm" onClick={exportCsv}>
            <Download size={14} />
            Export CSV
          </button>
          <button
            className="btn btn-primary btn-sm"
            onClick={() => {
              setEditItem(null);
              setShowModal(true);
            }}
          >
            <Plus size={15} />
            Add Packet
          </button>
        </div>
      </div>

      <div className="admin-page">
        <div className="card">
          <div className="card-header">
            <div className="filters-row" style={{ width: '100%' }}>
              <div style={{ position: 'relative', flex: 1, minWidth: 220 }}>
                <Search size={16} style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
                <input
                  className="input"
                  style={{ paddingLeft: 34 }}
                  placeholder="Search barcode, kapan, lot, jangad, shape, karigar..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <select
                className="select"
                style={{ width: 180 }}
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="all">All Status</option>
                <option value="in_stock">In Stock</option>
                <option value="with_karigar">With Karigar</option>
                <option value="with_hpht">In HPHT</option>
                <option value="completed">Completed</option>
                <option value="damaged">Damaged / Hold</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Barcode</th>
                  <th>Kapan / Lot</th>
                  <th>Shape &amp; Grade</th>
                  <th className="text-right">Rough</th>
                  <th className="text-right">Expected</th>
                  <th className="text-right">Majuri (₹)</th>
                  <th>Stage</th>
                  <th>Status</th>
                  <th>Assigned Karigar</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={10} className="empty-state">Loading packets...</td>
                  </tr>
                ) : diamonds.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="empty-state">No diamond packets found.</td>
                  </tr>
                ) : (
                  diamonds.map((d) => {
                    const mj = calculateMajuri(d.roughWeight, majuriSlabs);
                    return (
                    <tr key={d.id}>
                      <td className="mono" style={{ fontWeight: 700, color: 'var(--primary)' }}>
                        {d.barcode}
                      </td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{d.kapanNo}{d.lotNo ? ` / ${d.lotNo}` : ''}</div>
                        <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                          {d.vepariName || 'Default'}{d.vepariRate > 0 ? ` • Bhav: ₹${d.vepariRate}/ct` : ''}
                        </div>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{d.shape} ({d.pieces} pcs)</div>
                        <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                          {d.color} / {d.clarity} / {d.cut}
                        </div>
                      </td>
                      <td className="text-right mono">{formatCarat(d.roughWeight)}</td>
                      <td className="text-right mono" style={{ fontWeight: 700 }}>{formatCarat(d.expectedWeight ?? d.currentWeight)}</td>
                      <td className="text-right">
                        <div className="mono" style={{ fontWeight: 800, color: '#047857' }}>
                          {formatINR(d.estimatedMajuri ?? mj.totalMajuri)}
                        </div>
                        <div className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                          @{formatINR(d.majuriRatePerCarat ?? mj.ratePerCarat, 0)}/ct
                        </div>
                      </td>
                      <td>{d.stage}</td>
                      <td><StatusBadge status={d.status} /></td>
                      <td>{d.assignedKarigarName || <span style={{ color: 'var(--text-muted)' }}>—</span>}</td>
                      <td>
                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6 }}>
                          <button className="icon-btn" title="Print Barcode Label" onClick={() => setPrintItem(d)}>
                            <Printer size={15} />
                          </button>
                          <button
                            className="icon-btn"
                            title="Edit Packet"
                            onClick={() => {
                              setEditItem(d);
                              setShowModal(true);
                            }}
                          >
                            <Pencil size={15} />
                          </button>
                          <button className="icon-btn danger" title="Delete Packet" onClick={() => handleDelete(d)}>
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {showModal && (
        <NewDiamondModal
          portal="admin"
          editDiamond={editItem}
          majuriSlabs={majuriSlabs}
          veparis={veparis}
          shapes={shapes}
          onVepariAdded={onVepariAdded}
          onClose={() => setShowModal(false)}
          onSaved={(saved, isEdit) => {
            setShowModal(false);
            addToast(isEdit ? `Updated ${saved.barcode}` : `Created packet ${saved.barcode}`, 'success');
            load();
            if (!isEdit) setPrintItem(saved);
          }}
        />
      )}

      {printItem && (
        <LabelPrintModal
          diamond={printItem}
          companyName={companyName}
          companyPhone={companyPhone}
          onClose={() => setPrintItem(null)}
        />
      )}
    </>
  );
}
