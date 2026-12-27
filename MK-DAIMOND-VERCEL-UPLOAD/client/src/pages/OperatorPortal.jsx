import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Gem,
  ScanLine,
  Camera,
  Plus,
  LogOut,
  ShieldCheck,
  Printer,
  ArrowUpRight,
  ArrowDownLeft,
  Clock,
  CheckCircle2,
  UserCheck,
  Search,
  Receipt,
  RotateCcw,
} from 'lucide-react';
import {
  apiRequest,
  formatCarat,
  formatDateTime,
  calculateMajuri,
  PROCESS_STAGES,
} from '../api.js';
import BarcodeSvg from '../components/BarcodeSvg.jsx';
import CameraScanner from '../components/CameraScanner.jsx';
import LabelPrintModal from '../components/LabelPrintModal.jsx';
import JamaReceiptModal from '../components/JamaReceiptModal.jsx';
import NewDiamondModal from '../components/NewDiamondModal.jsx';
import { StatusBadge, TxTypeBadge, ConditionBadge } from '../components/StatusBadge.jsx';

function playBeep(success = true) {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = success ? 880 : 300;
    gain.gain.value = 0.06;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + (success ? 0.09 : 0.18));
  } catch {
    // Ignore audio errors if blocked by browser policy
  }
}

const RETURN_CONDITIONS = [
  { key: 'ok', label: 'OK / Good' },
  { key: 'rework', label: 'Rework' },
  { key: 'damaged', label: 'Damaged' },
  { key: 'rejected', label: 'Rejected' },
];

export default function OperatorPortal({ user, settings, onLogout, addToast }) {
  const scanInputRef = useRef(null);
  const actionSectionRef = useRef(null);

  const [scanCode, setScanCode] = useState('');
  const [lookingUp, setLookingUp] = useState(false);
  const [scanError, setScanError] = useState('');

  const [selectedDiamond, setSelectedDiamond] = useState(null);
  const [history, setHistory] = useState([]);
  const [karigars, setKarigars] = useState([]);
  const [pendingDiamonds, setPendingDiamonds] = useState([]);
  const [pendingFilterKarigar, setPendingFilterKarigar] = useState('all');
  const [sampleDiamonds, setSampleDiamonds] = useState([]);
  const [recentTxs, setRecentTxs] = useState([]);

  const [actionMode, setActionMode] = useState('issue'); // 'issue' | 'jama'
  const [karigarId, setKarigarId] = useState('');
  const [stage, setStage] = useState('Polish');
  const [weightInput, setWeightInput] = useState('');
  const [piecesInput, setPiecesInput] = useState(1);
  const [returnCondition, setReturnCondition] = useState('ok');
  const [labourOverride, setLabourOverride] = useState('');
  const [markCompleted, setMarkCompleted] = useState(false);
  const [txNotes, setTxNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [showCamera, setShowCamera] = useState(false);
  const [showPrint, setShowPrint] = useState(null);
  const [showReceipt, setShowReceipt] = useState(null);
  const [showNewModal, setShowNewModal] = useState(false);

  const focusScanner = () => {
    setTimeout(() => {
      scanInputRef.current?.focus();
    }, 60);
  };

  const loadBaseData = useCallback(async () => {
    try {
      const [kRes, dRes, pRes, tRes] = await Promise.all([
        apiRequest('/api/karigars?activeOnly=true', { portal: 'operator' }),
        apiRequest('/api/diamonds', { portal: 'operator' }),
        apiRequest('/api/diamonds/pending-karigar', { portal: 'operator' }),
        apiRequest('/api/transactions/recent?limit=25', { portal: 'operator' }),
      ]);
      setKarigars(kRes.karigars || []);
      setSampleDiamonds((dRes.diamonds || []).slice(0, 6));
      setPendingDiamonds(pRes.diamonds || []);
      setRecentTxs(tRes.transactions || []);
    } catch (err) {
      addToast(err.message, 'error');
    }
  }, [addToast]);

  useEffect(() => {
    loadBaseData();
    focusScanner();
  }, [loadBaseData]);

  const applyDiamondSelection = useCallback((diamond, txHistory = [], forceMode = null) => {
    setSelectedDiamond(diamond);
    setHistory(txHistory);
    setPiecesInput(diamond.pieces || 1);
    setReturnCondition('ok');
    setLabourOverride('');
    setTxNotes('');

    const targetMode = forceMode || (diamond.status === 'with_karigar' ? 'jama' : 'issue');
    setActionMode(targetMode);

    if (targetMode === 'jama') {
      setKarigarId(diamond.assignedKarigarId || '');
      setWeightInput(String(diamond.currentWeight ?? ''));
      setStage(diamond.stage || 'Checked');
      setMarkCompleted(false);
    } else {
      setKarigarId('');
      setWeightInput(String(diamond.currentWeight ?? ''));
      setStage(diamond.stage === 'Ready for Issue' || diamond.stage === 'Rework' ? 'Polish' : diamond.stage || 'Polish');
      setMarkCompleted(false);
    }
  }, []);

  const lookupBarcode = useCallback(
    async (rawCode, forceMode = null) => {
      const code = String(rawCode || '').trim();
      if (!code) {
        setScanError('Please scan or type a barcode number.');
        return;
      }
      setLookingUp(true);
      setScanError('');
      try {
        const res = await apiRequest(`/api/diamonds/barcode/${encodeURIComponent(code)}`, {
          portal: 'operator',
        });
        playBeep(true);
        applyDiamondSelection(res.diamond, res.history || [], forceMode);
        setScanCode(res.diamond.barcode);
        addToast(
          forceMode === 'jama'
            ? `Ready for Return Jama: ${res.diamond.barcode}`
            : `Loaded ${res.diamond.barcode} (${res.diamond.shape}, ${formatCarat(res.diamond.currentWeight)} ct)`
        );
        if (forceMode === 'jama') {
          setTimeout(() => {
            actionSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }, 80);
        }
      } catch (err) {
        playBeep(false);
        setScanError(err.message);
        setSelectedDiamond(null);
        setHistory([]);
      } finally {
        setLookingUp(false);
      }
    },
    [applyDiamondSelection, addToast]
  );

  function handleScanSubmit(e) {
    e.preventDefault();
    lookupBarcode(scanCode);
  }

  async function openReceiptForTx(txId) {
    try {
      const res = await apiRequest(`/api/transactions/${txId}/receipt`, { portal: 'operator' });
      setShowReceipt(res.receipt);
    } catch (err) {
      addToast(err.message, 'error');
    }
  }

  async function handleTransactionSubmit(e) {
    e.preventDefault();
    if (!selectedDiamond) return;
    if (!karigarId) {
      addToast('Please select a Karigar first.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const endpoint = actionMode === 'issue' ? '/api/transactions/issue' : '/api/transactions/jama';
      const payload =
        actionMode === 'issue'
          ? {
              diamondId: selectedDiamond.id,
              karigarId,
              stage,
              issueWeight: Number(weightInput),
              pieces: Number(piecesInput),
              notes: txNotes,
            }
          : {
              diamondId: selectedDiamond.id,
              karigarId,
              stage,
              jamaWeight: Number(weightInput),
              pieces: Number(piecesInput),
              returnCondition,
              labourAmountOverride: labourOverride !== '' ? Number(labourOverride) : undefined,
              markCompleted: returnCondition === 'ok' ? markCompleted : false,
              notes: txNotes,
            };

      const res = await apiRequest(endpoint, { method: 'POST', body: payload, portal: 'operator' });
      playBeep(true);
      addToast(res.message, 'success');

      if (actionMode === 'jama' && res.receipt) {
        setShowReceipt(res.receipt);
      }

      const detail = await apiRequest(`/api/diamonds/${selectedDiamond.id}`, { portal: 'operator' });
      applyDiamondSelection(detail.diamond, detail.history || []);
      await loadBaseData();
      setScanCode('');
      focusScanner();
    } catch (err) {
      playBeep(false);
      addToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  }

  const issueRefWeight = selectedDiamond
    ? Number(selectedDiamond.lastIssueWeight || selectedDiamond.currentWeight || 0)
    : 0;
  const enteredWeight = Number(weightInput || 0);
  const liveLoss =
    actionMode === 'jama' && enteredWeight > 0
      ? Math.max(0, Math.round((issueRefWeight - enteredWeight) * 1000) / 1000)
      : 0;
  const liveLossPct =
    actionMode === 'jama' && issueRefWeight > 0 && enteredWeight > 0
      ? Math.round((liveLoss / issueRefWeight) * 10000) / 100
      : 0;

  const selectedKarigarObj = karigars.find((k) => k.id === karigarId);
  const roughMajuri = selectedDiamond
    ? calculateMajuri(selectedDiamond.roughWeight, settings?.majuriSlabs)
    : { totalMajuri: 0, ratePerCarat: 0, slabLabel: '—' };
  const autoLabour =
    actionMode === 'jama' && selectedDiamond && returnCondition !== 'rejected'
      ? roughMajuri.totalMajuri ||
        (selectedKarigarObj && enteredWeight > 0
          ? Math.round(enteredWeight * Number(selectedKarigarObj.ratePerCarat || 0) * 100) / 100
          : 0)
      : 0;

  const filteredPending =
    pendingFilterKarigar === 'all'
      ? pendingDiamonds
      : pendingDiamonds.filter((d) => d.assignedKarigarId === pendingFilterKarigar);

  return (
    <div style={{ minHeight: '100%' }}>
      {/* Top Header */}
      <header className="op-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div className="brand-mark" style={{ width: 38, height: 38 }}>
            <Gem size={20} />
          </div>
          <div>
            <div style={{ fontWeight: 800, fontSize: 16, lineHeight: 1.2 }}>
              {settings?.companyName || 'MD Diamond'}
            </div>
            <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
              Barcode Data Entry &amp; Karigar Return Jama Desk
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          {settings?.allowOperatorCreatePacket && (
            <button className="btn btn-outline btn-sm" onClick={() => setShowNewModal(true)}>
              <Plus size={15} />
              New Packet
            </button>
          )}
          <Link to="/admin/login" className="btn btn-ghost btn-sm" title="Open Separate Admin Panel">
            <ShieldCheck size={15} />
            Admin Panel
          </Link>
          <div
            style={{
              padding: '5px 10px',
              borderRadius: 999,
              background: 'var(--surface-alt)',
              border: '1px solid var(--border)',
              fontSize: 12,
              fontWeight: 600,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <UserCheck size={14} color="#1d4ed8" />
            {user?.name}
          </div>
          <button className="btn btn-outline btn-sm" onClick={onLogout}>
            <LogOut size={14} />
            Logout
          </button>
        </div>
      </header>

      <main className="op-main">
        {/* Hero Barcode Scanner Bar */}
        <section className="scanner-hero">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
            <div>
              <h1 style={{ margin: 0, fontSize: 20, fontWeight: 800, display: 'flex', alignItems: 'center', gap: 9 }}>
                <ScanLine size={22} color="#38bdf8" />
                Scan Diamond Barcode (Issue / Return Jama)
              </h1>
              <p style={{ margin: '4px 0 0', fontSize: 13, color: '#cbd5e1' }}>
                Barcode gun thi scan karo (auto-Enter) athva niche Pending Queue mathi direct &ldquo;Return Jama&rdquo; dabavo.
              </p>
            </div>
            <span
              style={{
                padding: '5px 11px',
                borderRadius: 999,
                background: 'rgba(16, 185, 129, 0.2)',
                border: '1px solid rgba(52, 211, 153, 0.35)',
                color: '#a7f3d0',
                fontSize: 11.5,
                fontWeight: 700,
              }}
            >
              ● Scanner Ready &bull; Pending Return: {pendingDiamonds.length}
            </span>
          </div>

          <form onSubmit={handleScanSubmit} className="scanner-bar">
            <div className="scanner-input-wrap">
              <Search size={19} />
              <input
                ref={scanInputRef}
                className="scanner-input"
                placeholder="Scan or type Barcode / Jangad / Lot No (e.g. MDD-2026-0002)"
                value={scanCode}
                onChange={(e) => setScanCode(e.target.value)}
                autoComplete="off"
              />
            </div>
            <button type="submit" className="btn btn-primary btn-lg" disabled={lookingUp} style={{ background: '#0ea5e9' }}>
              <ScanLine size={18} />
              {lookingUp ? 'Searching...' : 'Fetch Details'}
            </button>
            <button
              type="button"
              className="btn btn-lg"
              onClick={() => setShowCamera(true)}
              style={{ background: 'rgba(255,255,255,0.14)', color: '#fff', border: '1px solid rgba(255,255,255,0.28)' }}
            >
              <Camera size={18} />
              Camera Scan
            </button>
          </form>

          {sampleDiamonds.length > 0 && (
            <div className="quick-chips">
              <span style={{ fontSize: 11.5, color: '#94a3b8', fontWeight: 600 }}>Quick Test Barcodes:</span>
              {sampleDiamonds.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  className="chip"
                  onClick={() => lookupBarcode(d.barcode)}
                  title={`${d.shape} ${d.currentWeight}ct — ${d.status}`}
                >
                  {d.barcode} {d.status === 'with_karigar' ? '• Return' : ''}
                </button>
              ))}
            </div>
          )}

          {scanError && (
            <div
              style={{
                marginTop: 12,
                padding: '10px 14px',
                borderRadius: 9,
                background: 'rgba(239, 68, 68, 0.22)',
                border: '1px solid rgba(248, 113, 113, 0.5)',
                color: '#fee2e2',
                fontWeight: 600,
                fontSize: 13,
              }}
            >
              {scanError}
            </div>
          )}
        </section>

        {/* Main Workspace Grid */}
        {selectedDiamond && (
          <section className="op-grid" ref={actionSectionRef}>
            {/* Left: Diamond Packet Details */}
            <div className="card">
              <div className="card-header">
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <h2 className="card-title mono" style={{ fontSize: 18 }}>
                      {selectedDiamond.barcode}
                    </h2>
                    <StatusBadge status={selectedDiamond.status} />
                  </div>
                  <p className="card-subtitle">
                    Kapan: <strong>{selectedDiamond.kapanNo}</strong> &bull; Lot:{' '}
                    <strong>{selectedDiamond.lotNo}</strong>
                    {selectedDiamond.jangadNo ? (
                      <>
                        {' '}
                        &bull; Jangad: <strong>{selectedDiamond.jangadNo}</strong>
                      </>
                    ) : null}
                  </p>
                </div>
                <button className="btn btn-outline btn-sm" onClick={() => setShowPrint(selectedDiamond)}>
                  <Printer size={15} />
                  Print Label
                </button>
              </div>
              <div className="card-body">
                <div
                  style={{
                    background: '#fff',
                    border: '1px dashed var(--border-strong)',
                    borderRadius: 10,
                    padding: 10,
                    textAlign: 'center',
                  }}
                >
                  <BarcodeSvg value={selectedDiamond.barcode} height={46} width={1.8} />
                </div>

                <div className="spec-grid">
                  <div className="spec-box">
                    <div className="spec-label">Current Wt</div>
                    <div className="spec-value mono" style={{ color: 'var(--primary)' }}>
                      {formatCarat(selectedDiamond.currentWeight)} ct
                    </div>
                  </div>
                  <div className="spec-box">
                    <div className="spec-label">Rough Wt</div>
                    <div className="spec-value mono">{formatCarat(selectedDiamond.roughWeight)} ct</div>
                  </div>
                  <div className="spec-box">
                    <div className="spec-label">Shape</div>
                    <div className="spec-value">{selectedDiamond.shape}</div>
                  </div>
                  <div className="spec-box">
                    <div className="spec-label">Pieces</div>
                    <div className="spec-value mono">{selectedDiamond.pieces} pcs</div>
                  </div>
                  <div className="spec-box">
                    <div className="spec-label">Color</div>
                    <div className="spec-value">{selectedDiamond.color}</div>
                  </div>
                  <div className="spec-box">
                    <div className="spec-label">Clarity</div>
                    <div className="spec-value">{selectedDiamond.clarity}</div>
                  </div>
                  <div className="spec-box">
                    <div className="spec-label">Cut / Pol / Sym</div>
                    <div className="spec-value" style={{ fontSize: 13.5 }}>
                      {selectedDiamond.cut}/{selectedDiamond.polishGrade}/{selectedDiamond.symmetry}
                    </div>
                  </div>
                  <div className="spec-box">
                    <div className="spec-label">Current Stage</div>
                    <div className="spec-value" style={{ fontSize: 13.5 }}>{selectedDiamond.stage}</div>
                  </div>
                </div>

                {selectedDiamond.assignedKarigarName && (
                  <div
                    style={{
                      marginTop: 14,
                      padding: '12px 14px',
                      borderRadius: 10,
                      background: 'var(--amber-soft)',
                      border: '1px solid #fde68a',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      flexWrap: 'wrap',
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 11, fontWeight: 700, color: '#92400e', textTransform: 'uppercase' }}>
                        Currently With Karigar (Pending Return Jama)
                      </div>
                      <div style={{ fontWeight: 700, fontSize: 14.5, color: '#78350f' }}>
                        {selectedDiamond.assignedKarigarName}{' '}
                        <span className="mono" style={{ fontSize: 12 }}>
                          ({selectedDiamond.assignedKarigarCode})
                        </span>
                      </div>
                    </div>
                    <div style={{ fontSize: 12, color: '#92400e' }}>
                      Issued: {formatDateTime(selectedDiamond.assignedAt)}
                    </div>
                  </div>
                )}

                {selectedDiamond.notes && (
                  <div style={{ marginTop: 12, fontSize: 12.5, color: 'var(--text-secondary)' }}>
                    <strong>Notes:</strong> {selectedDiamond.notes}
                  </div>
                )}

                {/* Packet Movement History */}
                <div style={{ marginTop: 20 }}>
                  <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Clock size={14} />
                    Packet History ({history.length})
                  </div>
                  {history.length === 0 ? (
                    <div style={{ fontSize: 12.5, color: 'var(--text-muted)', padding: '12px 0' }}>
                      No Issue or Return Jama entries recorded yet for this packet.
                    </div>
                  ) : (
                    <div className="table-wrap" style={{ border: '1px solid var(--border)', borderRadius: 10 }}>
                      <table className="table">
                        <thead>
                          <tr>
                            <th>Type</th>
                            <th>Karigar</th>
                            <th>Condition</th>
                            <th className="text-right">Wt (ct)</th>
                            <th>Time</th>
                          </tr>
                        </thead>
                        <tbody>
                          {history.map((h) => (
                            <tr key={h.id}>
                              <td><TxTypeBadge type={h.type} /></td>
                              <td style={{ fontWeight: 600 }}>{h.karigarName}</td>
                              <td>
                                {h.type === 'jama' ? (
                                  <ConditionBadge condition={h.returnCondition || 'ok'} />
                                ) : (
                                  <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{h.stage}</span>
                                )}
                              </td>
                              <td className="text-right mono">
                                {h.type === 'jama'
                                  ? `${formatCarat(h.jamaWeight)} (-${formatCarat(h.weightLoss)})`
                                  : formatCarat(h.issueWeight)}
                              </td>
                              <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>{formatDateTime(h.createdAt)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Right: Karigar Issue / Return Jama Form */}
            <div className="card">
              <div className="card-header">
                <div>
                  <h2 className="card-title">Karigar Issue / Return Jama</h2>
                  <p className="card-subtitle">
                    Hira ne karigar ma aapva (Issue) athva <strong>Return Jama</strong> kari Slip print karo.
                  </p>
                </div>
              </div>
              <div className="card-body">
                <div className="mode-tabs">
                  <button
                    type="button"
                    className={`mode-tab ${actionMode === 'issue' ? 'active-issue' : ''}`}
                    onClick={() => {
                      setActionMode('issue');
                      setWeightInput(String(selectedDiamond.currentWeight ?? ''));
                    }}
                  >
                    <ArrowUpRight size={15} style={{ verticalAlign: -3, marginRight: 4 }} />
                    Assign / Issue (Aapvu)
                  </button>
                  <button
                    type="button"
                    className={`mode-tab ${actionMode === 'jama' ? 'active-jama' : ''}`}
                    onClick={() => {
                      setActionMode('jama');
                      setKarigarId(selectedDiamond.assignedKarigarId || karigarId);
                      setWeightInput(String(selectedDiamond.currentWeight ?? ''));
                    }}
                  >
                    <ArrowDownLeft size={15} style={{ verticalAlign: -3, marginRight: 4 }} />
                    Return Jama (Pachu Levu)
                  </button>
                </div>

                <form onSubmit={handleTransactionSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div className="field">
                    <label>Select Karigar *</label>
                    <select
                      className="select"
                      value={karigarId}
                      onChange={(e) => {
                        setKarigarId(e.target.value);
                        const found = karigars.find((k) => k.id === e.target.value);
                        if (found && actionMode === 'issue') {
                          setStage(found.department);
                        }
                      }}
                      required
                    >
                      <option value="">-- Choose Karigar --</option>
                      {karigars.map((k) => (
                        <option key={k.id} value={k.id}>
                          {k.code} — {k.name} ({k.department}) • ₹{k.ratePerCarat}/ct • Pending: {k.pendingCount}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-grid-2">
                    <div className="field">
                      <label>{actionMode === 'issue' ? 'Issue Weight (ct) *' : 'Return Jama Weight (ct) *'}</label>
                      <input
                        className="input mono"
                        type="number"
                        step="0.001"
                        min="0.001"
                        required
                        value={weightInput}
                        onChange={(e) => setWeightInput(e.target.value)}
                      />
                    </div>
                    <div className="field">
                      <label>Pieces</label>
                      <input
                        className="input mono"
                        type="number"
                        min="1"
                        value={piecesInput}
                        onChange={(e) => setPiecesInput(e.target.value)}
                      />
                    </div>
                  </div>

                  {actionMode === 'jama' && (
                    <div className="field">
                      <label>Return Condition (Hira ni Sthiti)</label>
                      <div className="condition-grid">
                        {RETURN_CONDITIONS.map((c) => (
                          <button
                            key={c.key}
                            type="button"
                            className={`condition-btn ${returnCondition === c.key ? `active-${c.key}` : ''}`}
                            onClick={() => {
                              setReturnCondition(c.key);
                              if (c.key !== 'ok') setMarkCompleted(false);
                            }}
                          >
                            {c.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="form-grid-2">
                    <div className="field">
                      <label>Process Stage</label>
                      <select className="select" value={stage} onChange={(e) => setStage(e.target.value)}>
                        {PROCESS_STAGES.map((st) => (
                          <option key={st} value={st}>{st}</option>
                        ))}
                      </select>
                    </div>
                    {actionMode === 'jama' && (
                      <div className="field">
                        <label>Labour ₹ (Auto: ₹{autoLabour.toFixed(2)})</label>
                        <input
                          className="input mono"
                          type="number"
                          step="0.01"
                          min="0"
                          placeholder={`Auto ₹${autoLabour.toFixed(2)}`}
                          value={labourOverride}
                          onChange={(e) => setLabourOverride(e.target.value)}
                        />
                      </div>
                    )}
                  </div>

                  {actionMode === 'jama' && (
                    <>
                      <div className={`loss-pill ${liveLossPct > 8 ? 'high' : ''}`}>
                        <span>
                          Auto Weight Loss ({formatCarat(issueRefWeight)} → {formatCarat(enteredWeight)} ct)
                        </span>
                        <span className="mono">
                          {formatCarat(liveLoss)} ct ({liveLossPct}%)
                        </span>
                      </div>

                      {returnCondition === 'ok' && (
                        <label
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 9,
                            padding: '10px 12px',
                            borderRadius: 9,
                            background: 'var(--surface-alt)',
                            border: '1px solid var(--border)',
                            cursor: 'pointer',
                            fontSize: 13,
                            fontWeight: 600,
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={markCompleted}
                            onChange={(e) => setMarkCompleted(e.target.checked)}
                          />
                          Final Return Completed (Office Vault Jama)
                        </label>
                      )}
                    </>
                  )}

                  <div className="field">
                    <label>Remark / Notes</label>
                    <textarea
                      className="textarea"
                      placeholder={
                        actionMode === 'issue'
                          ? 'e.g. Priority polish, keep weight above 1.20ct...'
                          : 'e.g. Return checked OK, minor chip on girdle, rework needed...'
                      }
                      value={txNotes}
                      onChange={(e) => setTxNotes(e.target.value)}
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className={`btn btn-lg ${actionMode === 'issue' ? 'btn-primary' : 'btn-emerald'}`}
                  >
                    <CheckCircle2 size={18} />
                    {submitting
                      ? 'Saving...'
                      : actionMode === 'issue'
                      ? 'Save Issue to Karigar'
                      : 'Confirm Return Jama & Print Slip'}
                  </button>
                </form>
              </div>
            </div>
          </section>
        )}

        {/* Pending Return Jama Queue (Direct 1-click Return Jama!) */}
        <section className="card">
          <div className="card-header" style={{ flexWrap: 'wrap' }}>
            <div>
              <h2 className="card-title">
                <RotateCcw size={17} color="#d97706" />
                Pending With Karigars (Return Jama Queue)
                <span className="pending-pill-count">{filteredPending.length}</span>
              </h2>
              <p className="card-subtitle">
                Karigar pase rakhela hira — sidho <strong>&ldquo;Return Jama&rdquo;</strong> click karo athva barcode scan karo.
              </p>
            </div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <select
                className="select"
                style={{ width: 210 }}
                value={pendingFilterKarigar}
                onChange={(e) => setPendingFilterKarigar(e.target.value)}
              >
                <option value="all">All Karigars ({pendingDiamonds.length})</option>
                {karigars.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.name} ({k.pendingCount})
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Barcode</th>
                  <th>Kapan / Lot</th>
                  <th>Shape / Grade</th>
                  <th>Karigar</th>
                  <th>Stage</th>
                  <th className="text-right">Issued Wt</th>
                  <th>Issued Time</th>
                  <th className="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredPending.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="empty-state">
                      All diamonds are returned! No pending packets with karigars.
                    </td>
                  </tr>
                ) : (
                  filteredPending.map((d) => (
                    <tr key={d.id}>
                      <td className="mono" style={{ fontWeight: 700, color: 'var(--primary)' }}>
                        {d.barcode}
                      </td>
                      <td>
                        {d.kapanNo} / {d.lotNo}
                      </td>
                      <td>
                        {d.shape} &bull; {d.color}/{d.clarity}
                      </td>
                      <td style={{ fontWeight: 600 }}>
                        {d.assignedKarigarName}{' '}
                        <span className="mono" style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                          ({d.assignedKarigarCode})
                        </span>
                      </td>
                      <td>{d.stage}</td>
                      <td className="text-right mono" style={{ fontWeight: 700 }}>
                        {formatCarat(d.currentWeight)} ct
                      </td>
                      <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        {formatDateTime(d.assignedAt)}
                      </td>
                      <td className="text-right">
                        <button
                          className="btn btn-emerald btn-sm"
                          onClick={() => lookupBarcode(d.barcode, 'jama')}
                        >
                          <ArrowDownLeft size={14} />
                          Return Jama
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Recent Entries Table */}
        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Recent Issue &amp; Return Jama Entries</h2>
              <p className="card-subtitle">Click &ldquo;Slip&rdquo; on any Return Jama entry to print receipt.</p>
            </div>
            <button className="btn btn-outline btn-sm" onClick={loadBaseData}>
              Refresh
            </button>
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>TX No</th>
                  <th>Barcode</th>
                  <th>Type</th>
                  <th>Karigar</th>
                  <th>Condition</th>
                  <th className="text-right">Issue Wt</th>
                  <th className="text-right">Return Wt</th>
                  <th className="text-right">Loss</th>
                  <th className="text-right">Labour</th>
                  <th>Time</th>
                  <th className="text-right">Slip</th>
                </tr>
              </thead>
              <tbody>
                {recentTxs.length === 0 ? (
                  <tr>
                    <td colSpan={11} className="empty-state">No entries yet.</td>
                  </tr>
                ) : (
                  recentTxs.map((t) => (
                    <tr key={t.id}>
                      <td className="mono" style={{ fontWeight: 600 }}>{t.txNo}</td>
                      <td
                        className="mono"
                        style={{ fontWeight: 700, color: 'var(--primary)', cursor: 'pointer' }}
                        onClick={() => lookupBarcode(t.barcode)}
                      >
                        {t.barcode}
                      </td>
                      <td><TxTypeBadge type={t.type} /></td>
                      <td style={{ fontWeight: 600 }}>{t.karigarName}</td>
                      <td>
                        {t.type === 'jama' ? (
                          <ConditionBadge condition={t.returnCondition || 'ok'} />
                        ) : (
                          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{t.stage}</span>
                        )}
                      </td>
                      <td className="text-right mono">{formatCarat(t.issueWeight)}</td>
                      <td className="text-right mono">{t.jamaWeight != null ? formatCarat(t.jamaWeight) : '—'}</td>
                      <td className="text-right mono" style={{ color: t.weightLoss > 0 ? '#b45309' : 'var(--text-muted)' }}>
                        {t.type === 'jama' ? `${formatCarat(t.weightLoss)}` : '—'}
                      </td>
                      <td className="text-right mono">
                        {t.type === 'jama' ? `₹${Number(t.labourAmount || 0).toFixed(0)}` : '—'}
                      </td>
                      <td style={{ color: 'var(--text-muted)', fontSize: 12 }}>{formatDateTime(t.createdAt)}</td>
                      <td className="text-right">
                        {t.type === 'jama' ? (
                          <button
                            className="btn btn-outline btn-sm"
                            onClick={() => openReceiptForTx(t.id)}
                            title="Print Return Jama Slip"
                          >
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
        </section>
      </main>

      {showCamera && (
        <CameraScanner
          onClose={() => setShowCamera(false)}
          onDetected={(code) => {
            setShowCamera(false);
            lookupBarcode(code);
          }}
        />
      )}

      {showPrint && (
        <LabelPrintModal
          diamond={showPrint}
          companyName={settings?.companyName || 'MD Diamond'}
          onClose={() => setShowPrint(null)}
        />
      )}

      {showReceipt && (
        <JamaReceiptModal receipt={showReceipt} onClose={() => setShowReceipt(null)} />
      )}

      {showNewModal && (
        <NewDiamondModal
          portal="operator"
          majuriSlabs={settings?.majuriSlabs}
          onClose={() => setShowNewModal(false)}
          onSaved={(diamond) => {
            setShowNewModal(false);
            addToast(`Packet ${diamond.barcode} created!`, 'success');
            loadBaseData();
            applyDiamondSelection(diamond, []);
          }}
        />
      )}
    </div>
  );
}
