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
  Flame,
  MapPin,
} from 'lucide-react';
import {
  apiRequest,
  formatCarat,
  formatDateTime,
  formatINR,
  calculateMajuri,
  PROCESS_STAGES,
  DIAMOND_SHAPES,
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
    // ignore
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
  const trackInputRef = useRef(null);
  const actionSectionRef = useRef(null);

  const [portalView, setPortalView] = useState('desk'); // 'desk' | 'track'

  const [scanCode, setScanCode] = useState('');
  const [lookingUp, setLookingUp] = useState(false);
  const [scanError, setScanError] = useState('');

  const [trackCode, setTrackCode] = useState('');
  const [trackResult, setTrackResult] = useState(null);
  const [trackHistory, setTrackHistory] = useState([]);
  const [trackError, setTrackError] = useState('');
  const [trackSearch, setTrackSearch] = useState('');

  const [selectedDiamond, setSelectedDiamond] = useState(null);
  const [history, setHistory] = useState([]);
  const [karigars, setKarigars] = useState([]);
  const [allDiamonds, setAllDiamonds] = useState([]);
  const [pendingDiamonds, setPendingDiamonds] = useState([]);
  const [pendingFilterKarigar, setPendingFilterKarigar] = useState('all');
  const [recentTxs, setRecentTxs] = useState([]);

  // 'issue' | 'jama' | 'hpht_issue' | 'hpht_jama'
  const [actionMode, setActionMode] = useState('issue');
  const [karigarId, setKarigarId] = useState('');
  const [hphtParty, setHphtParty] = useState('HPHT Lab');
  const [stage, setStage] = useState('Polish');
  const [weightInput, setWeightInput] = useState('');
  const [piecesInput, setPiecesInput] = useState(1);
  const [returnCondition, setReturnCondition] = useState('ok');
  const [labourOverride, setLabourOverride] = useState('');
  const [markCompleted, setMarkCompleted] = useState(false);
  const [txNotes, setTxNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [showCamera, setShowCamera] = useState(false);
  const [cameraTarget, setCameraTarget] = useState('desk'); // 'desk' | 'track'
  const [showPrint, setShowPrint] = useState(null);
  const [showReceipt, setShowReceipt] = useState(null);
  const [showNewModal, setShowNewModal] = useState(false);

  const focusScanner = () => {
    setTimeout(() => scanInputRef.current?.focus(), 60);
  };

  const loadBaseData = useCallback(async () => {
    try {
      const [kRes, dRes, pRes, tRes] = await Promise.all([
        apiRequest('/api/karigars?activeOnly=true', { portal: 'operator' }),
        apiRequest('/api/diamonds', { portal: 'operator' }),
        apiRequest('/api/diamonds/pending-karigar', { portal: 'operator' }),
        apiRequest('/api/transactions/recent?limit=30', { portal: 'operator' }),
      ]);
      setKarigars(kRes.karigars || []);
      setAllDiamonds(dRes.diamonds || []);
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

    let targetMode = forceMode;
    if (!targetMode) {
      if (diamond.status === 'with_hpht') targetMode = 'hpht_jama';
      else if (diamond.status === 'with_karigar') targetMode = 'jama';
      else targetMode = 'issue';
    }
    setActionMode(targetMode);

    if (targetMode === 'jama') {
      setKarigarId(diamond.assignedKarigarId || '');
      setWeightInput(String(diamond.currentWeight ?? diamond.expectedWeight ?? diamond.roughWeight ?? ''));
      setStage(diamond.stage || 'Checked');
      setMarkCompleted(false);
    } else if (targetMode === 'hpht_issue') {
      setHphtParty(diamond.hphtParty || 'HPHT Lab');
      setWeightInput(String(diamond.currentWeight ?? diamond.expectedWeight ?? diamond.roughWeight ?? ''));
      setStage('HPHT');
      setMarkCompleted(false);
    } else if (targetMode === 'hpht_jama') {
      setHphtParty(diamond.hphtParty || 'HPHT Lab');
      setWeightInput(String(diamond.lastIssueWeight ?? diamond.currentWeight ?? diamond.expectedWeight ?? ''));
      setStage('HPHT Done');
      setMarkCompleted(false);
    } else {
      setKarigarId('');
      setWeightInput(String(diamond.currentWeight ?? diamond.expectedWeight ?? diamond.roughWeight ?? ''));
      setStage(
        diamond.stage === 'Ready for Issue' || diamond.stage === 'Rework'
          ? 'Polish'
          : diamond.stage || 'Polish'
      );
      setMarkCompleted(false);
    }
  }, []);

  const lookupBarcode = useCallback(
    async (rawCode, forceMode = null) => {
      const code = String(rawCode || '').trim();
      if (!code) {
        setScanError('Please scan or type a 6-digit barcode number.');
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
        setPortalView('desk');
        addToast(`Loaded ${res.diamond.barcode} (${res.diamond.shape})`);
        if (forceMode) {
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

  const lookupTracking = useCallback(
    async (rawCode) => {
      const code = String(rawCode || '').trim();
      if (!code) {
        setTrackError('Please scan or enter a barcode to track.');
        return;
      }
      setTrackError('');
      try {
        const res = await apiRequest(`/api/diamonds/barcode/${encodeURIComponent(code)}`, {
          portal: 'operator',
        });
        playBeep(true);
        setTrackResult(res.diamond);
        setTrackHistory(res.history || []);
        setTrackCode(res.diamond.barcode);
      } catch (err) {
        playBeep(false);
        setTrackError(err.message);
        setTrackResult(null);
        setTrackHistory([]);
      }
    },
    []
  );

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
    if ((actionMode === 'issue' || actionMode === 'jama') && !karigarId) {
      addToast('Please select a Karigar first.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      let endpoint = '/api/transactions/issue';
      let payload = {};

      if (actionMode === 'issue') {
        endpoint = '/api/transactions/issue';
        payload = {
          diamondId: selectedDiamond.id,
          karigarId,
          stage,
          issueWeight: Number(weightInput),
          pieces: Number(piecesInput),
          notes: txNotes,
        };
      } else if (actionMode === 'jama') {
        endpoint = '/api/transactions/jama';
        payload = {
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
      } else if (actionMode === 'hpht_issue') {
        endpoint = '/api/transactions/hpht-issue';
        payload = {
          diamondId: selectedDiamond.id,
          hphtParty: hphtParty.trim() || 'HPHT Lab',
          karigarId: karigarId || undefined,
          issueWeight: Number(weightInput),
          pieces: Number(piecesInput),
          notes: txNotes,
        };
      } else if (actionMode === 'hpht_jama') {
        endpoint = '/api/transactions/hpht-jama';
        payload = {
          diamondId: selectedDiamond.id,
          hphtParty: hphtParty.trim() || 'HPHT Lab',
          karigarId: karigarId || undefined,
          jamaWeight: Number(weightInput),
          pieces: Number(piecesInput),
          returnCondition,
          markCompleted: returnCondition === 'ok' ? markCompleted : false,
          notes: txNotes,
        };
      }

      const res = await apiRequest(endpoint, { method: 'POST', body: payload, portal: 'operator' });
      playBeep(true);
      addToast(res.message, 'success');

      if ((actionMode === 'jama' || actionMode === 'hpht_jama') && res.receipt) {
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

  const isJamaLike = actionMode === 'jama' || actionMode === 'hpht_jama';
  const issueRefWeight = selectedDiamond
    ? Number(selectedDiamond.lastIssueWeight || selectedDiamond.currentWeight || selectedDiamond.expectedWeight || 0)
    : 0;
  const enteredWeight = Number(weightInput || 0);
  const liveLoss =
    isJamaLike && enteredWeight > 0
      ? Math.max(0, Math.round((issueRefWeight - enteredWeight) * 1000) / 1000)
      : 0;
  const liveLossPct =
    isJamaLike && issueRefWeight > 0 && enteredWeight > 0
      ? Math.round((liveLoss / issueRefWeight) * 10000) / 100
      : 0;

  const selectedKarigarObj = karigars.find((k) => k.id === karigarId);
  const packetVepari = (settings?.veparis || []).find((v) => v.id === selectedDiamond?.vepariId);
  // Majuri strictly calculated on Rough Weight ONLY (expectedWeight is for print only)
  const roughWtMajuri = selectedDiamond
    ? calculateMajuri(
        selectedDiamond.roughWeight,
        packetVepari?.majuriSlabs || settings?.majuriSlabs
      )
    : { totalMajuri: 0, ratePerCarat: 0, slabLabel: '—' };
  const autoLabour =
    actionMode === 'jama' && selectedDiamond && returnCondition !== 'rejected'
      ? roughWtMajuri.totalMajuri ||
        (selectedKarigarObj
          ? Math.round(Number(selectedDiamond.roughWeight || 0) * Number(selectedKarigarObj.ratePerCarat || 0) * 100) / 100
          : 0)
      : 0;

  const filteredPending =
    pendingFilterKarigar === 'all'
      ? pendingDiamonds
      : pendingFilterKarigar === 'hpht'
      ? pendingDiamonds.filter((d) => d.status === 'with_hpht')
      : pendingDiamonds.filter((d) => d.assignedKarigarId === pendingFilterKarigar);

  const filteredTrackPackets = allDiamonds.filter((d) => {
    if (!trackSearch.trim()) return true;
    const q = trackSearch.trim().toLowerCase();
    return (
      String(d.barcode).toLowerCase().includes(q) ||
      (d.kapanNo || '').toLowerCase().includes(q) ||
      (d.lotNo || '').toLowerCase().includes(q) ||
      (d.shape || '').toLowerCase().includes(q) ||
      (d.vepariName || '').toLowerCase().includes(q) ||
      (d.assignedKarigarName || '').toLowerCase().includes(q) ||
      (d.hphtParty || '').toLowerCase().includes(q)
    );
  });

  const chronologicalTrackHistory = trackHistory.slice().reverse();

  return (
    <div style={{ minHeight: '100%' }}>
      {/* Top Header with Packet Tracking Switch */}
      <header className="op-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div className="brand-mark" style={{ width: 38, height: 38 }}>
              <Gem size={20} />
            </div>
            <div>
              <div style={{ fontWeight: 800, fontSize: 16, lineHeight: 1.2 }}>
                {settings?.companyName || 'MK Diamond'}
              </div>
              <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                Staff Barcode, HPHT &amp; Packet Tracking
              </div>
            </div>
          </div>

          <div
            style={{
              display: 'inline-flex',
              gap: 4,
              padding: 4,
              borderRadius: 10,
              background: 'var(--surface-alt)',
              border: '1px solid var(--border)',
            }}
          >
            <button
              type="button"
              className={`btn btn-sm ${portalView === 'desk' ? 'btn-primary' : 'btn-ghost'}`}
              onClick={() => {
                setPortalView('desk');
                focusScanner();
              }}
            >
              <ScanLine size={15} />
              Barcode Desk
            </button>
            <button
              type="button"
              className="btn btn-sm btn-emerald"
              onClick={() => {
                setPortalView('desk');
                if (selectedDiamond) {
                  setActionMode(selectedDiamond.status === 'with_karigar' ? 'jama' : 'issue');
                  setTimeout(() => {
                    actionSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }, 60);
                } else {
                  focusScanner();
                  addToast('Scan barcode or pick a packet below to Issue / Return.', 'success');
                }
              }}
            >
              <ArrowUpRight size={14} />
              <ArrowDownLeft size={14} />
              Issue / Return
            </button>
            <button
              type="button"
              className={`btn btn-sm ${portalView === 'track' ? 'btn-primary' : 'btn-ghost'}`}
              onClick={() => {
                setPortalView('track');
                setTimeout(() => trackInputRef.current?.focus(), 60);
              }}
            >
              <MapPin size={15} />
              Packet Tracking
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          {settings?.allowOperatorCreatePacket && (
            <button className="btn btn-outline btn-sm" onClick={() => setShowNewModal(true)}>
              <Plus size={15} />
              New Packet
            </button>
          )}
          <Link to="/admin/login" className="btn btn-ghost btn-sm">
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

      {portalView === 'track' ? (
        <main className="op-main">
          {/* Packet Tracking Hero */}
          <section className="scanner-hero" style={{ background: 'linear-gradient(135deg, #0f172a 0%, #3b0764 100%)' }}>
            <h1 style={{ margin: 0, fontSize: 20, fontWeight: 800, display: 'flex', alignItems: 'center', gap: 9 }}>
              <MapPin size={22} color="#c084fc" />
              Packet Tracking (Scan &rarr; Full Process History)
            </h1>
            <p style={{ margin: '4px 0 0', fontSize: 13, color: '#e2e8f0' }}>
              Barcode scan kari ne hira ni badhi details ane atyar sudhi ni badhi process (Karigar Issue, Return Jama, HPHT Issue/Jama) step-by-step jovo.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                lookupTracking(trackCode);
              }}
              className="scanner-bar"
            >
              <div className="scanner-input-wrap">
                <Search size={19} />
                <input
                  ref={trackInputRef}
                  className="scanner-input"
                  placeholder="Scan or enter 6-digit Barcode / Jangad / Lot No"
                  value={trackCode}
                  onChange={(e) => setTrackCode(e.target.value)}
                  autoComplete="off"
                />
              </div>
              <button type="submit" className="btn btn-purple btn-lg">
                <MapPin size={18} />
                Track Packet
              </button>
              <button
                type="button"
                className="btn btn-lg"
                onClick={() => {
                  setCameraTarget('track');
                  setShowCamera(true);
                }}
                style={{ background: 'rgba(255,255,255,0.14)', color: '#fff', border: '1px solid rgba(255,255,255,0.28)' }}
              >
                <Camera size={18} />
                Camera
              </button>
            </form>
            {trackError && (
              <div style={{ marginTop: 12, padding: '10px 14px', borderRadius: 9, background: 'rgba(239,68,68,0.25)', color: '#fee2e2', fontWeight: 600 }}>
                {trackError}
              </div>
            )}
          </section>

          {trackResult && (
            <section className="op-grid">
              {/* Diamond Summary */}
              <div className="card">
                <div className="card-header">
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <h2 className="card-title mono" style={{ fontSize: 20 }}>{trackResult.barcode}</h2>
                      <StatusBadge status={trackResult.status} />
                    </div>
                    <p className="card-subtitle">
                      Vepari: <strong>{trackResult.vepariName || 'MK Diamond'}</strong> &bull; Kapan: <strong>{trackResult.kapanNo}</strong> / Lot: <strong>{trackResult.lotNo}</strong>
                    </p>
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button className="btn btn-outline btn-sm" onClick={() => setShowPrint(trackResult)}>
                      <Printer size={14} /> Label
                    </button>
                    <button className="btn btn-primary btn-sm" onClick={() => lookupBarcode(trackResult.barcode)}>
                      Action
                    </button>
                  </div>
                </div>
                <div className="card-body">
                  <div style={{ textAlign: 'center', border: '1px dashed var(--border-strong)', borderRadius: 10, padding: 10 }}>
                    <BarcodeSvg value={trackResult.barcode} height={46} width={1.85} />
                  </div>
                  <div className="spec-grid">
                    <div className="spec-box">
                      <div className="spec-label">Rough Wt</div>
                      <div className="spec-value mono">{formatCarat(trackResult.roughWeight)} ct</div>
                    </div>
                    <div className="spec-box">
                      <div className="spec-label">Expected Wt</div>
                      <div className="spec-value mono" style={{ color: 'var(--primary)' }}>
                        {formatCarat(trackResult.expectedWeight ?? trackResult.currentWeight)} ct
                      </div>
                    </div>
                    <div className="spec-box">
                      <div className="spec-label">Shape / Cut</div>
                      <div className="spec-value">{trackResult.shape}</div>
                    </div>
                    <div className="spec-box">
                      <div className="spec-label">Pieces</div>
                      <div className="spec-value mono">{trackResult.pieces} pcs</div>
                    </div>
                    <div className="spec-box">
                      <div className="spec-label">Color / Clarity</div>
                      <div className="spec-value">{trackResult.color} / {trackResult.clarity}</div>
                    </div>
                    <div className="spec-box">
                      <div className="spec-label">Current Stage</div>
                      <div className="spec-value" style={{ fontSize: 13.5 }}>{trackResult.stage}</div>
                    </div>
                    <div className="spec-box">
                      <div className="spec-label">With Now</div>
                      <div className="spec-value" style={{ fontSize: 13 }}>
                        {trackResult.hphtParty || trackResult.assignedKarigarName || 'Office Stock'}
                      </div>
                    </div>
                    <div className="spec-box">
                      <div className="spec-label">Est. Majuri</div>
                      <div className="spec-value mono" style={{ color: '#047857' }}>
                        {formatINR(trackResult.estimatedMajuri || 0, 0)}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Process Timeline */}
              <div className="card">
                <div className="card-header">
                  <div>
                    <h2 className="card-title">
                      <Clock size={17} color="#7e22ce" />
                      Process Timeline ({chronologicalTrackHistory.length + 1} Steps)
                    </h2>
                    <p className="card-subtitle">Start thi atyar sudhi aa hira ma shu process thayu che.</p>
                  </div>
                </div>
                <div className="card-body">
                  <div className="track-timeline">
                    <div className="track-step">
                      <span className="track-dot created" />
                      <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                        <strong>Packet Created</strong>
                        <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{formatDateTime(trackResult.createdAt)}</span>
                      </div>
                      <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 4 }}>
                        Rough: <strong className="mono">{formatCarat(trackResult.roughWeight)} ct</strong> &bull; Expected: <strong className="mono">{formatCarat(trackResult.expectedWeight ?? trackResult.currentWeight)} ct</strong> &bull; {trackResult.shape}
                      </div>
                    </div>

                    {chronologicalTrackHistory.map((step) => {
                      const dotClass =
                        step.type === 'hpht_issue' || step.type === 'hpht_jama'
                          ? 'hpht'
                          : step.type === 'jama'
                          ? 'jama'
                          : '';
                      return (
                        <div key={step.id} className="track-step">
                          <span className={`track-dot ${dotClass}`} />
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                              <TxTypeBadge type={step.type} />
                              <span className="mono" style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{step.txNo}</span>
                            </div>
                            <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{formatDateTime(step.createdAt)}</span>
                          </div>
                          <div style={{ fontSize: 13, marginTop: 6, fontWeight: 600 }}>
                            {step.karigarName} <span style={{ color: 'var(--text-muted)', fontWeight: 500 }}>({step.stage})</span>
                          </div>
                          <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 3 }}>
                            {step.type === 'jama' || step.type === 'hpht_jama' ? (
                              <>
                                Issue: <span className="mono">{formatCarat(step.issueWeight)}</span> &rarr; Return: <strong className="mono">{formatCarat(step.jamaWeight)} ct</strong> &bull; Loss: <strong className="mono">{formatCarat(step.weightLoss)} ct</strong>{' '}
                                <ConditionBadge condition={step.returnCondition || 'ok'} />
                              </>
                            ) : (
                              <>
                                Weight: <strong className="mono">{formatCarat(step.issueWeight)} ct</strong> &bull; {step.pieces || 1} pcs
                              </>
                            )}
                          </div>
                          {step.notes && (
                            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
                              Note: {step.notes}
                            </div>
                          )}
                          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
                            By: {step.operatorName}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* All Packets Quick Browse for Tracking */}
          <section className="card">
            <div className="card-header" style={{ flexWrap: 'wrap' }}>
              <h2 className="card-title">All Packets ({filteredTrackPackets.length})</h2>
              <input
                className="input"
                style={{ maxWidth: 300 }}
                placeholder="Search barcode, kapan, cut, vepari..."
                value={trackSearch}
                onChange={(e) => setTrackSearch(e.target.value)}
              />
            </div>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Barcode</th>
                    <th>Vepari / Kapan</th>
                    <th>Cut / Shape</th>
                    <th className="text-right">Rough</th>
                    <th className="text-right">Expected</th>
                    <th>Status</th>
                    <th>With Now</th>
                    <th className="text-right">Track</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredTrackPackets.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="empty-state">No diamond packets found. Add a new packet first!</td>
                    </tr>
                  ) : (
                    filteredTrackPackets.map((d) => (
                      <tr key={d.id}>
                        <td className="mono" style={{ fontWeight: 700, color: 'var(--primary)' }}>{d.barcode}</td>
                        <td>
                          <strong>{d.kapanNo} / {d.lotNo}</strong>
                          <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{d.vepariName}</div>
                        </td>
                        <td>{d.shape}</td>
                        <td className="text-right mono">{formatCarat(d.roughWeight)}</td>
                        <td className="text-right mono">{formatCarat(d.expectedWeight ?? d.currentWeight)}</td>
                        <td><StatusBadge status={d.status} /></td>
                        <td>{d.hphtParty || d.assignedKarigarName || '—'}</td>
                        <td className="text-right">
                          <button className="btn btn-purple btn-sm" onClick={() => lookupTracking(d.barcode)}>
                            <MapPin size={13} /> Track
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </main>
      ) : (
        <main className="op-main">
          {/* Hero Barcode Scanner Bar */}
          <section className="scanner-hero">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
              <div>
                <h1 style={{ margin: 0, fontSize: 20, fontWeight: 800, display: 'flex', alignItems: 'center', gap: 9 }}>
                  <ScanLine size={22} color="#38bdf8" />
                  Scan Diamond Barcode (Issue / Return Jama / HPHT)
                </h1>
                <p style={{ margin: '4px 0 0', fontSize: 13, color: '#cbd5e1' }}>
                  6-digit barcode gun thi scan karo (auto-Enter) athva camera thi scan karo.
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
                ● Scanner Ready &bull; Pending: {pendingDiamonds.length}
              </span>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                lookupBarcode(scanCode);
              }}
              className="scanner-bar"
            >
              <div className="scanner-input-wrap">
                <Search size={19} />
                <input
                  ref={scanInputRef}
                  className="scanner-input"
                  placeholder="Scan or type 6-digit Barcode (e.g. 100001)"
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
                onClick={() => {
                  setCameraTarget('desk');
                  setShowCamera(true);
                }}
                style={{ background: 'rgba(255,255,255,0.14)', color: '#fff', border: '1px solid rgba(255,255,255,0.28)' }}
              >
                <Camera size={18} />
                Camera Scan
              </button>
            </form>

            {allDiamonds.length > 0 && (
              <div className="quick-chips">
                <span style={{ fontSize: 11.5, color: '#94a3b8', fontWeight: 600 }}>Recent Packets:</span>
                {allDiamonds.slice(0, 6).map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    className="chip"
                    onClick={() => lookupBarcode(d.barcode)}
                  >
                    {d.barcode} {d.status === 'with_hpht' ? '• HPHT' : d.status === 'with_karigar' ? '• Return' : ''}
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
                      Vepari: <strong>{selectedDiamond.vepariName || 'Default'}</strong> &bull; Kapan: <strong>{selectedDiamond.kapanNo}</strong> &bull; Lot: <strong>{selectedDiamond.lotNo}</strong>
                    </p>
                  </div>
                  <button className="btn btn-outline btn-sm" onClick={() => setShowPrint(selectedDiamond)}>
                    <Printer size={15} />
                    Print Label
                  </button>
                </div>
                <div className="card-body">
                  <div style={{ background: '#fff', border: '1px dashed var(--border-strong)', borderRadius: 10, padding: 10, textAlign: 'center' }}>
                    <BarcodeSvg value={selectedDiamond.barcode} height={46} width={1.85} />
                  </div>

                  <div className="spec-grid">
                    <div className="spec-box">
                      <div className="spec-label">Rough Wt</div>
                      <div className="spec-value mono">{formatCarat(selectedDiamond.roughWeight)} ct</div>
                    </div>
                    <div className="spec-box">
                      <div className="spec-label">Expected Wt</div>
                      <div className="spec-value mono" style={{ color: 'var(--primary)' }}>
                        {formatCarat(selectedDiamond.expectedWeight ?? selectedDiamond.currentWeight)} ct
                      </div>
                    </div>
                    <div className="spec-box">
                      <div className="spec-label">Shape / Cut</div>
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
                      <div className="spec-label">Current Stage</div>
                      <div className="spec-value" style={{ fontSize: 13.5 }}>{selectedDiamond.stage}</div>
                    </div>
                    <div className="spec-box">
                      <div className="spec-label">Est. Majuri</div>
                      <div className="spec-value mono" style={{ color: '#047857' }}>
                        {formatINR(selectedDiamond.estimatedMajuri || 0, 0)}
                      </div>
                    </div>
                  </div>

                  {(selectedDiamond.assignedKarigarName || selectedDiamond.hphtParty) && (
                    <div
                      style={{
                        marginTop: 14,
                        padding: '12px 14px',
                        borderRadius: 10,
                        background: selectedDiamond.status === 'with_hpht' ? '#f3e8ff' : 'var(--amber-soft)',
                        border: selectedDiamond.status === 'with_hpht' ? '1px solid #d8b4fe' : '1px solid #fde68a',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 10,
                        flexWrap: 'wrap',
                      }}
                    >
                      <div>
                        <div style={{ fontSize: 11, fontWeight: 700, color: selectedDiamond.status === 'with_hpht' ? '#6b21a8' : '#92400e', textTransform: 'uppercase' }}>
                          {selectedDiamond.status === 'with_hpht' ? 'Currently In HPHT' : 'Currently With Karigar'}
                        </div>
                        <div style={{ fontWeight: 700, fontSize: 14.5 }}>
                          {selectedDiamond.hphtParty || selectedDiamond.assignedKarigarName}
                        </div>
                      </div>
                      <div style={{ fontSize: 12 }}>
                        Issued: {formatDateTime(selectedDiamond.assignedAt)}
                      </div>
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
                        No Issue, Return Jama, or HPHT entries yet.
                      </div>
                    ) : (
                      <div className="table-wrap" style={{ border: '1px solid var(--border)', borderRadius: 10 }}>
                        <table className="table">
                          <thead>
                            <tr>
                              <th>Type</th>
                              <th>Karigar / Lab</th>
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
                                  {h.type === 'jama' || h.type === 'hpht_jama' ? (
                                    <ConditionBadge condition={h.returnCondition || 'ok'} />
                                  ) : (
                                    <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{h.stage}</span>
                                  )}
                                </td>
                                <td className="text-right mono">
                                  {h.type === 'jama' || h.type === 'hpht_jama'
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

              {/* Right: 4-Mode Action Panel (Issue / Return Jama / HPHT Issue / HPHT Jama) */}
              <div className="card">
                <div className="card-header">
                  <div>
                    <h2 className="card-title">Karigar &amp; HPHT Entry</h2>
                    <p className="card-subtitle">
                      Karigar Issue, Return Jama, <strong>HPHT Issue</strong>, athva <strong>HPHT Jama</strong> record karo.
                    </p>
                  </div>
                </div>
                <div className="card-body">
                  <div className="mode-tabs-4">
                    <button
                      type="button"
                      className={`mode-tab ${actionMode === 'issue' ? 'active-issue' : ''}`}
                      onClick={() => {
                        setActionMode('issue');
                        setWeightInput(String(selectedDiamond.currentWeight ?? selectedDiamond.expectedWeight ?? ''));
                      }}
                    >
                      <ArrowUpRight size={14} style={{ verticalAlign: -2, marginRight: 3 }} />
                      Issue
                    </button>
                    <button
                      type="button"
                      className={`mode-tab ${actionMode === 'jama' ? 'active-jama' : ''}`}
                      onClick={() => {
                        setActionMode('jama');
                        setKarigarId(selectedDiamond.assignedKarigarId || karigarId);
                        setWeightInput(String(selectedDiamond.currentWeight ?? selectedDiamond.expectedWeight ?? ''));
                      }}
                    >
                      <ArrowDownLeft size={14} style={{ verticalAlign: -2, marginRight: 3 }} />
                      Return Jama
                    </button>
                    <button
                      type="button"
                      className={`mode-tab ${actionMode === 'hpht_issue' ? 'active-hpht' : ''}`}
                      onClick={() => {
                        setActionMode('hpht_issue');
                        setStage('HPHT');
                        setWeightInput(String(selectedDiamond.currentWeight ?? selectedDiamond.expectedWeight ?? ''));
                      }}
                    >
                      <Flame size={14} style={{ verticalAlign: -2, marginRight: 3 }} />
                      HPHT Issue
                    </button>
                    <button
                      type="button"
                      className={`mode-tab ${actionMode === 'hpht_jama' ? 'active-hpht-jama' : ''}`}
                      onClick={() => {
                        setActionMode('hpht_jama');
                        setStage('HPHT Done');
                        setHphtParty(selectedDiamond.hphtParty || 'HPHT Lab');
                        setWeightInput(String(selectedDiamond.lastIssueWeight ?? selectedDiamond.currentWeight ?? ''));
                      }}
                    >
                      <Flame size={14} style={{ verticalAlign: -2, marginRight: 3 }} />
                      HPHT Jama
                    </button>
                  </div>

                  <form onSubmit={handleTransactionSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                    {(actionMode === 'hpht_issue' || actionMode === 'hpht_jama') ? (
                      <div className="form-grid-2">
                        <div className="field">
                          <label>HPHT Lab / Party Name *</label>
                          <input
                            className="input"
                            required
                            placeholder="e.g. HPHT Lab"
                            value={hphtParty}
                            onChange={(e) => setHphtParty(e.target.value)}
                          />
                        </div>
                        <div className="field">
                          <label>Karigar (Optional)</label>
                          <select className="select" value={karigarId} onChange={(e) => setKarigarId(e.target.value)}>
                            <option value="">-- Optional --</option>
                            {karigars.map((k) => (
                              <option key={k.id} value={k.id}>{k.code} — {k.name}</option>
                            ))}
                          </select>
                        </div>
                      </div>
                    ) : (
                      <div className="field">
                        <label>Select Karigar *</label>
                        <select
                          className="select"
                          value={karigarId}
                          onChange={(e) => {
                            setKarigarId(e.target.value);
                            const found = karigars.find((k) => k.id === e.target.value);
                            if (found && actionMode === 'issue') setStage(found.department);
                          }}
                          required
                        >
                          <option value="">-- Choose Karigar --</option>
                          {karigars.map((k) => (
                            <option key={k.id} value={k.id}>
                              {k.code} — {k.name} ({k.department}) • Pending: {k.pendingCount}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <div className="form-grid-2">
                      <div className="field">
                        <label>
                          {actionMode === 'issue'
                            ? 'Issue Weight (ct) *'
                            : actionMode === 'hpht_issue'
                            ? 'HPHT Issue Weight (ct) *'
                            : actionMode === 'hpht_jama'
                            ? 'HPHT Return Weight (ct) *'
                            : 'Return Jama Weight (ct) *'}
                        </label>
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

                    {isJamaLike && (
                      <div className="field">
                        <label>Return Condition</label>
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

                    {(actionMode === 'issue' || actionMode === 'jama') && (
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
                            <label>
                              Majuri ₹ (Rough Wt {formatCarat(selectedDiamond?.roughWeight)}ct &times; ₹{roughWtMajuri.ratePerCarat}/ct = {formatINR(autoLabour)})
                            </label>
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
                    )}

                    {isJamaLike && (
                      <>
                        <div className={`loss-pill ${liveLossPct > 8 ? 'high' : ''}`}>
                          <span>
                            Auto Weight Loss ({formatCarat(issueRefWeight)} &rarr; {formatCarat(enteredWeight)} ct)
                          </span>
                          <span className="mono">
                            {formatCarat(liveLoss)} ct ({liveLossPct}%)
                          </span>
                        </div>

                        {returnCondition === 'ok' && (
                          <label style={{ display: 'flex', alignItems: 'center', gap: 9, padding: '10px 12px', borderRadius: 9, background: 'var(--surface-alt)', border: '1px solid var(--border)', cursor: 'pointer', fontSize: 13, fontWeight: 600 }}>
                            <input
                              type="checkbox"
                              checked={markCompleted}
                              onChange={(e) => setMarkCompleted(e.target.checked)}
                            />
                            Final Completed (Office Vault Jama)
                          </label>
                        )}
                      </>
                    )}

                    <div className="field">
                      <label>Remark / Notes</label>
                      <textarea
                        className="textarea"
                        placeholder="Add remarks..."
                        value={txNotes}
                        onChange={(e) => setTxNotes(e.target.value)}
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className={`btn btn-lg ${
                        actionMode === 'issue'
                          ? 'btn-primary'
                          : actionMode === 'jama'
                          ? 'btn-emerald'
                          : 'btn-purple'
                      }`}
                    >
                      <CheckCircle2 size={18} />
                      {submitting
                        ? 'Saving...'
                        : actionMode === 'issue'
                        ? 'Save Issue to Karigar'
                        : actionMode === 'jama'
                        ? 'Confirm Return Jama & Print Slip'
                        : actionMode === 'hpht_issue'
                        ? 'Confirm HPHT Issue'
                        : 'Confirm HPHT Jama & Print Slip'}
                    </button>
                  </form>
                </div>
              </div>
            </section>
          )}

          {/* Pending Queue (Karigar + HPHT) */}
          <section className="card">
            <div className="card-header" style={{ flexWrap: 'wrap' }}>
              <div>
                <h2 className="card-title">
                  <RotateCcw size={17} color="#d97706" />
                  Pending With Karigars / HPHT
                  <span className="pending-pill-count">{filteredPending.length}</span>
                </h2>
                <p className="card-subtitle">
                  Direct 1-click <strong>Return Jama</strong> athva <strong>HPHT Jama</strong>.
                </p>
              </div>
              <select
                className="select"
                style={{ width: 220 }}
                value={pendingFilterKarigar}
                onChange={(e) => setPendingFilterKarigar(e.target.value)}
              >
                <option value="all">All Pending ({pendingDiamonds.length})</option>
                <option value="hpht">Only In HPHT ({pendingDiamonds.filter((d) => d.status === 'with_hpht').length})</option>
                {karigars.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.name} ({k.pendingCount})
                  </option>
                ))}
              </select>
            </div>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Barcode</th>
                    <th>Kapan / Lot</th>
                    <th>Cut / Shape</th>
                    <th>Karigar / HPHT Lab</th>
                    <th>Status</th>
                    <th className="text-right">Issued Wt</th>
                    <th className="text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredPending.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="empty-state">No pending packets with karigars or HPHT.</td>
                    </tr>
                  ) : (
                    filteredPending.map((d) => (
                      <tr key={d.id}>
                        <td className="mono" style={{ fontWeight: 700, color: 'var(--primary)' }}>{d.barcode}</td>
                        <td>{d.kapanNo} / {d.lotNo}</td>
                        <td>{d.shape}</td>
                        <td style={{ fontWeight: 600 }}>{d.hphtParty || d.assignedKarigarName || '—'}</td>
                        <td><StatusBadge status={d.status} /></td>
                        <td className="text-right mono" style={{ fontWeight: 700 }}>
                          {formatCarat(d.lastIssueWeight ?? d.currentWeight)} ct
                        </td>
                        <td className="text-right">
                          {d.status === 'with_hpht' ? (
                            <button className="btn btn-purple btn-sm" onClick={() => lookupBarcode(d.barcode, 'hpht_jama')}>
                              <Flame size={13} /> HPHT Jama
                            </button>
                          ) : (
                            <button className="btn btn-emerald btn-sm" onClick={() => lookupBarcode(d.barcode, 'jama')}>
                              <ArrowDownLeft size={13} /> Return Jama
                            </button>
                          )}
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
                <h2 className="card-title">Recent Issue / Return Jama / HPHT Entries</h2>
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
                    <th>Karigar / Lab</th>
                    <th>Condition</th>
                    <th className="text-right">Issue Wt</th>
                    <th className="text-right">Return Wt</th>
                    <th className="text-right">Loss</th>
                    <th>Time</th>
                    <th className="text-right">Slip</th>
                  </tr>
                </thead>
                <tbody>
                  {recentTxs.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="empty-state">No entries yet.</td>
                    </tr>
                  ) : (
                    recentTxs.map((t) => (
                      <tr key={t.id}>
                        <td className="mono">{t.txNo}</td>
                        <td className="mono" style={{ fontWeight: 700, color: 'var(--primary)', cursor: 'pointer' }} onClick={() => lookupBarcode(t.barcode)}>
                          {t.barcode}
                        </td>
                        <td><TxTypeBadge type={t.type} /></td>
                        <td style={{ fontWeight: 600 }}>{t.karigarName}</td>
                        <td>
                          {t.type === 'jama' || t.type === 'hpht_jama' ? (
                            <ConditionBadge condition={t.returnCondition || 'ok'} />
                          ) : (
                            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{t.stage}</span>
                          )}
                        </td>
                        <td className="text-right mono">{formatCarat(t.issueWeight)}</td>
                        <td className="text-right mono">{t.jamaWeight != null ? formatCarat(t.jamaWeight) : '—'}</td>
                        <td className="text-right mono">{t.type === 'jama' || t.type === 'hpht_jama' ? formatCarat(t.weightLoss) : '—'}</td>
                        <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>{formatDateTime(t.createdAt)}</td>
                        <td className="text-right">
                          {t.type === 'jama' || t.type === 'hpht_jama' ? (
                            <button className="btn btn-outline btn-sm" onClick={() => openReceiptForTx(t.id)}>
                              <Receipt size={13} /> Slip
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
      )}

      {showCamera && (
        <CameraScanner
          onClose={() => setShowCamera(false)}
          onDetected={(code) => {
            setShowCamera(false);
            if (cameraTarget === 'track') {
              lookupTracking(code);
            } else {
              lookupBarcode(code);
            }
          }}
        />
      )}

      {showPrint && (
        <LabelPrintModal
          diamond={showPrint}
          companyName={settings?.companyName || 'MK Diamond'}
          companyPhone={settings?.companyPhone || '9033718186'}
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
          veparis={settings?.veparis || []}
          shapes={settings?.shapes || DIAMOND_SHAPES}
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
