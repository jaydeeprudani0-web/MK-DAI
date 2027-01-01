import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { fileURLToPath } from 'url';
import { loadDb, getDb, saveDb, resetDb, getDbPath, getStorageInfo, DEFAULT_MAJURI_SLABS, DEFAULT_SHAPES } from './store.js';
import { signToken, requireAuth, requireAdmin } from './auth.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT || 5000);
const HOST = process.env.HOST || '0.0.0.0';

app.set('trust proxy', 1);

const allowedOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(',').map((o) => o.trim()).filter(Boolean)
  : null;

app.use(
  cors(
    allowedOrigins && allowedOrigins.length > 0
      ? { origin: allowedOrigins, credentials: true }
      : undefined
  )
);
app.use(express.json({ limit: '5mb' }));

// Ensure DB is loaded before every API request (live MongoDB Atlas sync or local file)
app.use('/api', async (req, res, next) => {
  if (req.path === '/health') return next();
  try {
    await loadDb();
    return next();
  } catch (err) {
    console.error('DB load error:', err.message);
    return res.status(500).json({ error: 'Database connection error: ' + err.message });
  }
});

function round3(n) {
  return Math.round((Number(n) || 0) * 1000) / 1000;
}

function round2(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

function getMajuriSlabs(db) {
  const slabs = db?.settings?.majuriSlabs;
  if (Array.isArray(slabs) && slabs.length > 0) return slabs;
  return DEFAULT_MAJURI_SLABS;
}

function getShapes(db) {
  const list = db?.settings?.shapes;
  if (Array.isArray(list) && list.length > 0) return list;
  return DEFAULT_SHAPES.slice();
}

function calculateMajuri(roughWeight, slabs = DEFAULT_MAJURI_SLABS) {
  const wt = Number(roughWeight || 0);
  if (!wt || wt <= 0) {
    return { slabLabel: '—', ratePerCarat: 0, totalMajuri: 0, belowMin: false };
  }
  const sorted = slabs.slice().sort((a, b) => Number(a.minCarat) - Number(b.minCarat));
  let matched = sorted.find((s) => {
    const min = Number(s.minCarat ?? 0);
    const max = s.maxCarat === null || s.maxCarat === '' || s.maxCarat === undefined ? Infinity : Number(s.maxCarat);
    return wt >= min - 1e-6 && wt <= max + 1e-6;
  });

  let belowMin = false;
  if (!matched) {
    if (wt < Number(sorted[0].minCarat)) {
      matched = sorted[0];
      belowMin = true;
    } else {
      matched = sorted[sorted.length - 1];
    }
  }

  const rate = Number(matched.ratePerCarat || 0);
  const label =
    matched.label ||
    (matched.maxCarat === null || matched.maxCarat === undefined
      ? `${Number(matched.minCarat).toFixed(2)} ct & Up`
      : `${Number(matched.minCarat).toFixed(2)} to ${Number(matched.maxCarat).toFixed(2)} ct`);

  return {
    slabLabel: belowMin ? `< ${Number(sorted[0].minCarat).toFixed(2)} ct (default)` : label,
    ratePerCarat: rate,
    totalMajuri: round2(wt * rate),
    belowMin,
  };
}

function makeId(prefix) {
  return `${prefix}-${crypto.randomBytes(4).toString('hex')}`;
}

function sanitizeUser(user) {
  const { passwordHash, ...safe } = user;
  return safe;
}

function normalizeSlabs(rawSlabs) {
  if (!Array.isArray(rawSlabs) || rawSlabs.length === 0) {
    return DEFAULT_MAJURI_SLABS.map((s) => ({ ...s }));
  }
  return rawSlabs
    .map((s, idx) => {
      const minCarat = Number(s.minCarat ?? 0);
      const maxCarat =
        s.maxCarat === null || s.maxCarat === '' || s.maxCarat === undefined
          ? null
          : Number(s.maxCarat);
      const ratePerCarat = Number(s.ratePerCarat ?? 0);
      return {
        id: s.id || `slab-${idx + 1}`,
        minCarat,
        maxCarat,
        ratePerCarat,
        label:
          maxCarat === null
            ? `${minCarat.toFixed(2)} ct & Up`
            : `${minCarat.toFixed(2)} to ${maxCarat.toFixed(2)} ct`,
      };
    })
    .sort((a, b) => a.minCarat - b.minCarat);
}

function getVeparis(db) {
  if (!Array.isArray(db.veparis) || db.veparis.length === 0) {
    db.veparis = [
      {
        id: 'vep-default',
        name: `${db.settings?.companyName || 'MK Diamond'} (Default)`,
        phone: '',
        city: db.settings?.defaultCity || 'Surat',
        notes: 'Default company majuri rate slabs',
        isDefault: true,
        majuriSlabs: getMajuriSlabs(db).map((s) => ({ ...s })),
        createdAt: new Date().toISOString(),
      },
    ];
  }
  return db.veparis;
}

function getVepariById(db, vepariId) {
  const list = getVeparis(db);
  if (vepariId) {
    const found = list.find((v) => v.id === vepariId);
    if (found) return found;
  }
  return list[0];
}

function getSlabsForVepari(db, vepariId) {
  const v = getVepariById(db, vepariId);
  if (v && Array.isArray(v.majuriSlabs) && v.majuriSlabs.length > 0) {
    return v.majuriSlabs;
  }
  return getMajuriSlabs(db);
}

function enrichDiamond(diamond, db) {
  const karigar = diamond.assignedKarigarId
    ? db.karigars.find((k) => k.id === diamond.assignedKarigarId) || null
    : null;
  const vepari = getVepariById(db, diamond.vepariId);
  const slabs = getSlabsForVepari(db, vepari?.id);
  const expectedWt =
    diamond.expectedWeight !== undefined && diamond.expectedWeight !== null
      ? Number(diamond.expectedWeight)
      : Number(diamond.currentWeight ?? diamond.roughWeight ?? 0);
  // Majuri strictly calculated on Rough Weight ONLY (expectedWeight is for print only)
  const majuri = calculateMajuri(diamond.roughWeight, slabs);
  const vepariRate = Number(diamond.vepariRate || 0);
  const vepariAmount =
    diamond.vepariAmount !== undefined && diamond.vepariAmount !== null && diamond.vepariAmount !== ''
      ? round2(diamond.vepariAmount)
      : round2(Number(diamond.roughWeight || 0) * vepariRate);
  return {
    ...diamond,
    expectedWeight: round3(expectedWt),
    vepariId: vepari?.id || 'vep-default',
    vepariName: vepari?.name || 'MK Diamond (Default)',
    vepariRate,
    vepariAmount,
    assignedKarigarName: karigar ? karigar.name : null,
    assignedKarigarCode: karigar ? karigar.code : null,
    assignedKarigarDept: karigar ? karigar.department : null,
    majuriSlabLabel: majuri.slabLabel,
    majuriRatePerCarat: majuri.ratePerCarat,
    estimatedMajuri: majuri.totalMajuri,
  };
}

function enrichKarigar(karigar, db) {
  const pendingDiamonds = db.diamonds.filter(
    (d) => d.status === 'with_karigar' && d.assignedKarigarId === karigar.id
  );
  const jamaTxs = db.transactions.filter(
    (t) => t.karigarId === karigar.id && t.type === 'jama'
  );
  const issueTxs = db.transactions.filter(
    (t) => t.karigarId === karigar.id && t.type === 'issue'
  );

  return {
    ...karigar,
    pendingCount: pendingDiamonds.length,
    pendingWeight: round3(pendingDiamonds.reduce((s, d) => s + Number(d.currentWeight || 0), 0)),
    totalIssueCount: issueTxs.length,
    totalJamaCount: jamaTxs.length,
    totalJamaWeight: round3(jamaTxs.reduce((s, t) => s + Number(t.jamaWeight || 0), 0)),
    totalLossWeight: round3(jamaTxs.reduce((s, t) => s + Number(t.weightLoss || 0), 0)),
  };
}

function generateBarcode(db) {
  let seq = Number(db.settings.nextPacketSeq || 100001);
  if (!Number.isFinite(seq) || seq < 100000 || seq > 999999) {
    seq = 100001;
  }
  let candidate = String(seq).padStart(6, '0').slice(-6);
  let attempts = 0;
  while (db.diamonds.some((d) => String(d.barcode) === candidate) && attempts < 1000000) {
    seq = seq >= 999999 ? 100000 : seq + 1;
    candidate = String(seq).padStart(6, '0').slice(-6);
    attempts += 1;
  }
  db.settings.nextPacketSeq = seq >= 999999 ? 100000 : seq + 1;
  return candidate;
}

function generateTxNo(db) {
  const seq = Number(db.settings.nextTxSeq || 1);
  db.settings.nextTxSeq = seq + 1;
  return `TX-${String(seq).padStart(4, '0')}`;
}

function isSameLocalDay(isoString, refDate = new Date()) {
  const d = new Date(isoString);
  return (
    d.getFullYear() === refDate.getFullYear() &&
    d.getMonth() === refDate.getMonth() &&
    d.getDate() === refDate.getDate()
  );
}

// ─── Health & Public Config ─────────────────────────────────────────────
app.get('/api/health', async (_req, res) => {
  const info = getStorageInfo();
  try {
    await loadDb();
    res.json({ ok: true, service: 'MK Diamond API', ...info, connected: true });
  } catch (err) {
    res.status(500).json({ ok: false, service: 'MK Diamond API', ...info, connected: false, error: err.message });
  }
});

app.get('/api/public/settings', (_req, res) => {
  const db = getDb();
  res.json({
    companyName: db.settings.companyName,
    companyPhone: db.settings.companyPhone || '9033718186',
    companyTagline: db.settings.companyTagline,
    barcodePrefix: db.settings.barcodePrefix,
    allowOperatorCreatePacket: Boolean(db.settings.allowOperatorCreatePacket),
    majuriSlabs: getMajuriSlabs(db),
    shapes: getShapes(db),
    veparis: getVeparis(db),
  });
});

// ─── Diamond Shapes / Cuts Master Routes ────────────────────────────────
app.get('/api/shapes', requireAuth, (_req, res) => {
  const db = getDb();
  res.json({ shapes: getShapes(db) });
});

app.post('/api/shapes', requireAuth, requireAdmin, async (req, res) => {
  const rawName = String(req.body?.name || '').trim();
  if (!rawName) {
    return res.status(400).json({ error: 'Cut / Shape name is required.' });
  }
  const db = getDb();
  const list = getShapes(db);
  if (list.some((s) => s.toLowerCase() === rawName.toLowerCase())) {
    return res.status(409).json({ error: `Cut / Shape "${rawName}" already exists.` });
  }
  list.push(rawName);
  db.settings.shapes = list;
  await saveDb(db);
  res.status(201).json({ shapes: list, added: rawName });
});

app.delete('/api/shapes/:name', requireAuth, requireAdmin, async (req, res) => {
  const target = decodeURIComponent(req.params.name || '').trim();
  const db = getDb();
  const list = getShapes(db);
  if (list.length <= 1) {
    return res.status(400).json({ error: 'At least one Cut / Shape must remain.' });
  }
  const idx = list.findIndex((s) => s.toLowerCase() === target.toLowerCase());
  if (idx === -1) {
    return res.status(404).json({ error: `Cut / Shape "${target}" not found.` });
  }
  list.splice(idx, 1);
  db.settings.shapes = list;
  await saveDb(db);
  res.json({ shapes: list });
});

// ─── Vepari (Party / Merchant) & Per-Vepari Majuri Slab Routes ──────────
app.get('/api/veparis', requireAuth, (_req, res) => {
  const db = getDb();
  res.json({ veparis: getVeparis(db) });
});

app.post('/api/veparis', requireAuth, requireAdmin, async (req, res) => {
  const { name, phone, city, notes, majuriSlabs } = req.body || {};
  if (!name || !String(name).trim()) {
    return res.status(400).json({ error: 'Vepari name is required.' });
  }
  const db = getDb();
  const list = getVeparis(db);
  const cleanName = String(name).trim();
  if (list.some((v) => v.name.toLowerCase() === cleanName.toLowerCase())) {
    return res.status(409).json({ error: `Vepari "${cleanName}" already exists.` });
  }

  const vepari = {
    id: makeId('vep'),
    name: cleanName,
    phone: String(phone || '').trim(),
    city: String(city || 'Surat').trim(),
    notes: String(notes || '').trim(),
    isDefault: false,
    majuriSlabs: normalizeSlabs(majuriSlabs || getMajuriSlabs(db)),
    createdAt: new Date().toISOString(),
  };
  list.push(vepari);
  await saveDb(db);
  res.status(201).json({ vepari });
});

app.put('/api/veparis/:id', requireAuth, requireAdmin, async (req, res) => {
  const db = getDb();
  const list = getVeparis(db);
  const idx = list.findIndex((v) => v.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Vepari not found.' });

  const existing = list[idx];
  const { name, phone, city, notes, majuriSlabs } = req.body || {};
  const nextSlabs = majuriSlabs ? normalizeSlabs(majuriSlabs) : existing.majuriSlabs;

  list[idx] = {
    ...existing,
    name: name !== undefined ? String(name).trim() || existing.name : existing.name,
    phone: phone !== undefined ? String(phone).trim() : existing.phone,
    city: city !== undefined ? String(city).trim() : existing.city,
    notes: notes !== undefined ? String(notes).trim() : existing.notes,
    majuriSlabs: nextSlabs,
  };

  if (existing.isDefault || idx === 0) {
    db.settings.majuriSlabs = nextSlabs.map((s) => ({ ...s }));
  }

  await saveDb(db);
  res.json({ vepari: list[idx] });
});

app.delete('/api/veparis/:id', requireAuth, requireAdmin, async (req, res) => {
  const db = getDb();
  const list = getVeparis(db);
  if (list.length <= 1) {
    return res.status(400).json({ error: 'Cannot delete the last remaining Vepari.' });
  }
  const idx = list.findIndex((v) => v.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Vepari not found.' });
  if (list[idx].isDefault) {
    return res.status(400).json({ error: 'Cannot delete the default Vepari.' });
  }
  const fallbackId = list.find((v) => v.id !== req.params.id)?.id || 'vep-default';
  for (const d of db.diamonds) {
    if (d.vepariId === req.params.id) d.vepariId = fallbackId;
  }
  list.splice(idx, 1);
  await saveDb(db);
  res.json({ ok: true });
});

// ─── Auth Routes ────────────────────────────────────────────────────────
app.post('/api/auth/login', async (req, res) => {
  const { username, password, portal } = req.body || {};
  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password are required.' });
  }
  const db = getDb();
  const user = db.users.find(
    (u) => u.username.toLowerCase() === String(username).trim().toLowerCase()
  );
  if (!user || !user.active) {
    return res.status(401).json({ error: 'Invalid username or account disabled.' });
  }
  const match = bcrypt.compareSync(String(password), user.passwordHash);
  if (!match) {
    return res.status(401).json({ error: 'Invalid username or password.' });
  }
  if (portal === 'admin' && user.role !== 'admin') {
    return res.status(403).json({
      error: 'Only Admin accounts can access the Admin Panel.',
    });
  }

  const token = signToken(user);
  res.json({ token, user: sanitizeUser(user) });
});

app.get('/api/auth/me', requireAuth, (req, res) => {
  const db = getDb();
  const user = db.users.find((u) => u.id === req.user.sub);
  if (!user || !user.active) {
    return res.status(401).json({ error: 'Account no longer active.' });
  }
  res.json({ user: sanitizeUser(user) });
});

// ─── Karigar Routes ─────────────────────────────────────────────────────
app.get('/api/karigars', requireAuth, (req, res) => {
  const db = getDb();
  const { activeOnly } = req.query;
  let list = db.karigars;
  if (activeOnly === 'true') {
    list = list.filter((k) => k.active);
  }
  res.json({ karigars: list.map((k) => enrichKarigar(k, db)) });
});

app.post('/api/karigars', requireAuth, requireAdmin, async (req, res) => {
  const { name, code, phone, department, ratePerCarat, notes } = req.body || {};
  if (!name || !String(name).trim()) {
    return res.status(400).json({ error: 'Karigar name is required.' });
  }
  const db = getDb();
  const nextNum = db.karigars.length + 1;
  const finalCode = (code && String(code).trim().toUpperCase()) || `KRG-${String(nextNum).padStart(2, '0')}`;
  if (db.karigars.some((k) => k.code.toUpperCase() === finalCode)) {
    return res.status(409).json({ error: `Karigar code ${finalCode} already exists.` });
  }

  const karigar = {
    id: makeId('krg'),
    code: finalCode,
    name: String(name).trim(),
    phone: String(phone || '').trim(),
    department: String(department || 'Polish').trim(),
    ratePerCarat: Number(ratePerCarat || 0),
    active: true,
    notes: String(notes || '').trim(),
    createdAt: new Date().toISOString(),
  };
  db.karigars.push(karigar);
  await saveDb(db);
  res.status(201).json({ karigar: enrichKarigar(karigar, db) });
});

app.put('/api/karigars/:id', requireAuth, requireAdmin, async (req, res) => {
  const db = getDb();
  const idx = db.karigars.findIndex((k) => k.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Karigar not found.' });

  const existing = db.karigars[idx];
  const { name, code, phone, department, ratePerCarat, active, notes } = req.body || {};
  const nextCode = code ? String(code).trim().toUpperCase() : existing.code;
  if (
    nextCode !== existing.code &&
    db.karigars.some((k) => k.id !== existing.id && k.code.toUpperCase() === nextCode)
  ) {
    return res.status(409).json({ error: `Karigar code ${nextCode} already exists.` });
  }

  db.karigars[idx] = {
    ...existing,
    code: nextCode,
    name: name !== undefined ? String(name).trim() : existing.name,
    phone: phone !== undefined ? String(phone).trim() : existing.phone,
    department: department !== undefined ? String(department).trim() : existing.department,
    ratePerCarat: ratePerCarat !== undefined ? Number(ratePerCarat || 0) : existing.ratePerCarat,
    active: active !== undefined ? Boolean(active) : existing.active,
    notes: notes !== undefined ? String(notes).trim() : existing.notes,
  };
  await saveDb(db);
  res.json({ karigar: enrichKarigar(db.karigars[idx], db) });
});

app.delete('/api/karigars/:id', requireAuth, requireAdmin, async (req, res) => {
  const db = getDb();
  const hasPending = db.diamonds.some(
    (d) => d.status === 'with_karigar' && d.assignedKarigarId === req.params.id
  );
  if (hasPending) {
    return res.status(409).json({
      error: 'Cannot delete karigar while diamond packets are still assigned to them. Collect Jama first.',
    });
  }
  const idx = db.karigars.findIndex((k) => k.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Karigar not found.' });
  db.karigars.splice(idx, 1);
  await saveDb(db);
  res.json({ ok: true });
});

// ─── Diamond Routes ─────────────────────────────────────────────────────
app.get('/api/diamonds', requireAuth, (req, res) => {
  const db = getDb();
  const { search, status, karigarId, stage } = req.query;
  let items = db.diamonds.slice();

  if (status && status !== 'all') {
    items = items.filter((d) => d.status === status);
  }
  if (karigarId && karigarId !== 'all') {
    items = items.filter((d) => d.assignedKarigarId === karigarId);
  }
  if (stage && stage !== 'all') {
    items = items.filter((d) => d.stage.toLowerCase() === String(stage).toLowerCase());
  }
  if (search && String(search).trim()) {
    const q = String(search).trim().toLowerCase();
    items = items.filter((d) => {
      const k = d.assignedKarigarId
        ? db.karigars.find((kr) => kr.id === d.assignedKarigarId)
        : null;
      return (
        d.barcode.toLowerCase().includes(q) ||
        (d.kapanNo || '').toLowerCase().includes(q) ||
        (d.lotNo || '').toLowerCase().includes(q) ||
        (d.jangadNo || '').toLowerCase().includes(q) ||
        (d.shape || '').toLowerCase().includes(q) ||
        (d.color || '').toLowerCase().includes(q) ||
        (d.clarity || '').toLowerCase().includes(q) ||
        (k && k.name.toLowerCase().includes(q))
      );
    });
  }

  items.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
  res.json({ diamonds: items.map((d) => enrichDiamond(d, db)) });
});

app.get('/api/diamonds/pending-karigar', requireAuth, (req, res) => {
  const db = getDb();
  const { karigarId, search } = req.query;
  let items = db.diamonds.filter(
    (d) => d.status === 'with_karigar' || d.status === 'with_hpht'
  );

  if (karigarId && karigarId !== 'all') {
    items = items.filter((d) => d.assignedKarigarId === karigarId);
  }
  if (search && String(search).trim()) {
    const q = String(search).trim().toLowerCase();
    items = items.filter((d) => {
      const k = d.assignedKarigarId
        ? db.karigars.find((kr) => kr.id === d.assignedKarigarId)
        : null;
      return (
        d.barcode.toLowerCase().includes(q) ||
        (d.kapanNo || '').toLowerCase().includes(q) ||
        (d.lotNo || '').toLowerCase().includes(q) ||
        (d.jangadNo || '').toLowerCase().includes(q) ||
        (k && k.name.toLowerCase().includes(q)) ||
        (k && k.code.toLowerCase().includes(q))
      );
    });
  }

  items.sort((a, b) => new Date(a.assignedAt || a.updatedAt) - new Date(b.assignedAt || b.updatedAt));
  res.json({ diamonds: items.map((d) => enrichDiamond(d, db)) });
});

app.get('/api/diamonds/barcode/:barcode', requireAuth, (req, res) => {
  const db = getDb();
  const code = decodeURIComponent(req.params.barcode || '').trim().toUpperCase();
  if (!code) {
    return res.status(400).json({ error: 'Please enter or scan a barcode.' });
  }

  let diamond = db.diamonds.find((d) => d.barcode.toUpperCase() === code);
  if (!diamond) {
    // Allow fallback match by Jangad or Lot number for fast operator lookup
    diamond = db.diamonds.find(
      (d) =>
        (d.jangadNo && d.jangadNo.toUpperCase() === code) ||
        (d.lotNo && d.lotNo.toUpperCase() === code)
    );
  }
  if (!diamond) {
    return res.status(404).json({
      error: `Barcode "${code}" not found in MK Diamond database.`,
    });
  }

  const history = db.transactions
    .filter((t) => t.diamondId === diamond.id)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  res.json({ diamond: enrichDiamond(diamond, db), history });
});

app.get('/api/diamonds/:id', requireAuth, (req, res) => {
  const db = getDb();
  const diamond = db.diamonds.find((d) => d.id === req.params.id);
  if (!diamond) return res.status(404).json({ error: 'Diamond packet not found.' });
  const history = db.transactions
    .filter((t) => t.diamondId === diamond.id)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  res.json({ diamond: enrichDiamond(diamond, db), history });
});

app.post('/api/diamonds', requireAuth, async (req, res) => {
  const db = getDb();
  if (req.user.role !== 'admin' && !db.settings.allowOperatorCreatePacket) {
    return res.status(403).json({ error: 'Only Admin can create new diamond packets.' });
  }

  const {
    barcode,
    kapanNo,
    lotNo,
    jangadNo,
    shape,
    roughWeight,
    expectedWeight,
    currentWeight,
    vepariId,
    vepariRate,
    vepariAmount,
    pieces,
    color,
    clarity,
    cut,
    polishGrade,
    symmetry,
    stage,
    notes,
  } = req.body || {};

  const finalRough = Number(roughWeight);
  if (!finalRough || finalRough <= 0) {
    return res.status(400).json({ error: 'Valid rough weight (carats > 0) is required.' });
  }

  const finalBarcode =
    barcode && String(barcode).trim()
      ? String(barcode).trim().toUpperCase()
      : generateBarcode(db);

  if (db.diamonds.some((d) => d.barcode.toUpperCase() === finalBarcode)) {
    return res.status(409).json({ error: `Barcode "${finalBarcode}" already exists.` });
  }

  const finalExpected =
    expectedWeight !== undefined && expectedWeight !== ''
      ? Number(expectedWeight)
      : currentWeight !== undefined && currentWeight !== ''
      ? Number(currentWeight)
      : finalRough;
  const resolvedVepari = getVepariById(db, vepariId);
  const finalVepariRate = Number(vepariRate || 0);
  const finalVepariAmount =
    vepariAmount !== undefined && vepariAmount !== '' && vepariAmount !== null
      ? round2(vepariAmount)
      : round2(round3(finalRough) * finalVepariRate);

  const now = new Date().toISOString();
  const diamond = {
    id: makeId('dm'),
    barcode: finalBarcode,
    kapanNo: String(kapanNo || 'KP-NEW').trim().toUpperCase(),
    lotNo: String(lotNo || '').trim().toUpperCase(),
    jangadNo: String(jangadNo || '').trim().toUpperCase(),
    vepariId: resolvedVepari?.id || 'vep-default',
    vepariRate: finalVepariRate,
    vepariAmount: finalVepariAmount,
    shape: String(shape || 'Round').trim(),
    roughWeight: round3(finalRough),
    expectedWeight: round3(finalExpected),
    currentWeight: round3(finalRough),
    pieces: Math.max(1, Number(pieces || 1)),
    color: String(color || 'E').trim().toUpperCase(),
    clarity: String(clarity || 'VS1').trim().toUpperCase(),
    cut: String(cut || 'EX').trim().toUpperCase(),
    polishGrade: String(polishGrade || 'EX').trim().toUpperCase(),
    symmetry: String(symmetry || 'EX').trim().toUpperCase(),
    stage: String(stage || 'Ready for Issue').trim(),
    status: 'in_stock',
    assignedKarigarId: null,
    assignedAt: null,
    lastIssueWeight: null,
    notes: String(notes || '').trim(),
    createdAt: now,
    updatedAt: now,
  };

  db.diamonds.unshift(diamond);
  await saveDb(db);
  res.status(201).json({ diamond: enrichDiamond(diamond, db) });
});

app.put('/api/diamonds/:id', requireAuth, requireAdmin, async (req, res) => {
  const db = getDb();
  const idx = db.diamonds.findIndex((d) => d.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Diamond packet not found.' });

  const existing = db.diamonds[idx];
  const body = req.body || {};
  const nextBarcode = body.barcode ? String(body.barcode).trim().toUpperCase() : existing.barcode;
  if (
    nextBarcode !== existing.barcode &&
    db.diamonds.some((d) => d.id !== existing.id && d.barcode.toUpperCase() === nextBarcode)
  ) {
    return res.status(409).json({ error: `Barcode "${nextBarcode}" already exists.` });
  }

  db.diamonds[idx] = {
    ...existing,
    barcode: nextBarcode,
    kapanNo: body.kapanNo !== undefined ? String(body.kapanNo).trim().toUpperCase() : existing.kapanNo,
    lotNo: body.lotNo !== undefined ? String(body.lotNo).trim().toUpperCase() : existing.lotNo,
    jangadNo: body.jangadNo !== undefined ? String(body.jangadNo).trim().toUpperCase() : existing.jangadNo,
    shape: body.shape !== undefined ? String(body.shape).trim() : existing.shape,
    vepariId: body.vepariId !== undefined ? getVepariById(db, body.vepariId).id : existing.vepariId,
    vepariRate: body.vepariRate !== undefined ? Number(body.vepariRate || 0) : Number(existing.vepariRate || 0),
    vepariAmount:
      body.vepariAmount !== undefined && body.vepariAmount !== ''
        ? round2(body.vepariAmount)
        : body.vepariRate !== undefined || body.roughWeight !== undefined
        ? round2(
            Number(body.roughWeight !== undefined ? body.roughWeight : existing.roughWeight || 0) *
              Number(body.vepariRate !== undefined ? body.vepariRate : existing.vepariRate || 0)
          )
        : existing.vepariAmount ?? 0,
    roughWeight: body.roughWeight !== undefined ? round3(body.roughWeight) : existing.roughWeight,
    expectedWeight:
      body.expectedWeight !== undefined
        ? round3(body.expectedWeight)
        : body.currentWeight !== undefined
        ? round3(body.currentWeight)
        : existing.expectedWeight ?? existing.currentWeight,
    currentWeight:
      body.expectedWeight !== undefined
        ? round3(body.expectedWeight)
        : body.currentWeight !== undefined
        ? round3(body.currentWeight)
        : existing.currentWeight,
    pieces: body.pieces !== undefined ? Math.max(1, Number(body.pieces || 1)) : existing.pieces,
    color: body.color !== undefined ? String(body.color).trim().toUpperCase() : existing.color,
    clarity: body.clarity !== undefined ? String(body.clarity).trim().toUpperCase() : existing.clarity,
    cut: body.cut !== undefined ? String(body.cut).trim().toUpperCase() : existing.cut,
    polishGrade: body.polishGrade !== undefined ? String(body.polishGrade).trim().toUpperCase() : existing.polishGrade,
    symmetry: body.symmetry !== undefined ? String(body.symmetry).trim().toUpperCase() : existing.symmetry,
    stage: body.stage !== undefined ? String(body.stage).trim() : existing.stage,
    status: body.status !== undefined ? String(body.status).trim() : existing.status,
    notes: body.notes !== undefined ? String(body.notes).trim() : existing.notes,
    updatedAt: new Date().toISOString(),
  };
  await saveDb(db);
  res.json({ diamond: enrichDiamond(db.diamonds[idx], db) });
});

app.delete('/api/diamonds/:id', requireAuth, requireAdmin, async (req, res) => {
  const db = getDb();
  const idx = db.diamonds.findIndex((d) => d.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Diamond packet not found.' });
  db.diamonds.splice(idx, 1);
  await saveDb(db);
  res.json({ ok: true });
});

// ─── Karigar Issue & Jama Transactions ──────────────────────────────────
app.post('/api/transactions/issue', requireAuth, async (req, res) => {
  const { diamondId, barcode, karigarId, stage, issueWeight, pieces, notes } = req.body || {};
  const db = getDb();

  const diamond = diamondId
    ? db.diamonds.find((d) => d.id === diamondId)
    : db.diamonds.find((d) => d.barcode.toUpperCase() === String(barcode || '').trim().toUpperCase());

  if (!diamond) return res.status(404).json({ error: 'Diamond packet not found.' });

  const karigar = db.karigars.find((k) => k.id === karigarId && k.active);
  if (!karigar) return res.status(400).json({ error: 'Please select an active karigar.' });

  const wt = issueWeight !== undefined && issueWeight !== '' ? round3(issueWeight) : diamond.currentWeight;
  if (!wt || wt <= 0) {
    return res.status(400).json({ error: 'Issue weight must be greater than 0.' });
  }

  const now = new Date().toISOString();
  const chosenStage = String(stage || karigar.department || 'Polish').trim();

  diamond.status = 'with_karigar';
  diamond.assignedKarigarId = karigar.id;
  diamond.assignedAt = now;
  diamond.stage = chosenStage;
  diamond.currentWeight = wt;
  diamond.lastIssueWeight = wt;
  diamond.updatedAt = now;

  const tx = {
    id: makeId('tx'),
    txNo: generateTxNo(db),
    diamondId: diamond.id,
    barcode: diamond.barcode,
    karigarId: karigar.id,
    karigarName: karigar.name,
    type: 'issue',
    stage: chosenStage,
    issueWeight: wt,
    jamaWeight: null,
    weightLoss: 0,
    pieces: Number(pieces || diamond.pieces || 1),
    operatorName: req.user.name,
    notes: String(notes || '').trim(),
    createdAt: now,
  };

  db.transactions.unshift(tx);
  await saveDb(db);

  res.status(201).json({
    message: `${diamond.barcode} assigned to ${karigar.name} (${chosenStage}).`,
    diamond: enrichDiamond(diamond, db),
    transaction: tx,
  });
});

app.post('/api/transactions/jama', requireAuth, async (req, res) => {
  const {
    diamondId,
    barcode,
    karigarId,
    stage,
    jamaWeight,
    pieces,
    markCompleted,
    returnCondition = 'ok',
    labourAmountOverride,
    notes,
  } = req.body || {};
  const db = getDb();

  const diamond = diamondId
    ? db.diamonds.find((d) => d.id === diamondId)
    : db.diamonds.find((d) => d.barcode.toUpperCase() === String(barcode || '').trim().toUpperCase());

  if (!diamond) return res.status(404).json({ error: 'Diamond packet not found.' });

  const resolvedKarigarId = karigarId || diamond.assignedKarigarId;
  const karigar = db.karigars.find((k) => k.id === resolvedKarigarId);
  if (!karigar) {
    return res.status(400).json({ error: 'Please select the karigar for Return Jama entry.' });
  }

  const finalJamaWt = round3(jamaWeight);
  if (!finalJamaWt || finalJamaWt <= 0) {
    return res.status(400).json({ error: 'Please enter valid Return Jama weight (carats > 0).' });
  }

  const issueWt = round3(diamond.lastIssueWeight || diamond.currentWeight || finalJamaWt);
  if (finalJamaWt > issueWt + 0.001) {
    return res.status(400).json({
      error: `Return Jama weight (${finalJamaWt} ct) cannot exceed issued weight (${issueWt} ct).`,
    });
  }

  const validConditions = ['ok', 'rework', 'damaged', 'rejected'];
  const condition = validConditions.includes(String(returnCondition).toLowerCase())
    ? String(returnCondition).toLowerCase()
    : 'ok';

  const loss = round3(Math.max(0, issueWt - finalJamaWt));
  const lossPercent = issueWt > 0 ? round2((loss / issueWt) * 100) : 0;
  // Majuri strictly calculated on Rough Weight ONLY (expectedWeight is for print only)
  const roughWt = Number(diamond.roughWeight || 0);
  const roughMajuri = calculateMajuri(roughWt, getSlabsForVepari(db, diamond.vepariId));
  const appliedRate = roughMajuri.ratePerCarat || Number(karigar.ratePerCarat || 0);
  const autoLabour = round2(roughWt * appliedRate);
  const labourAmount =
    labourAmountOverride !== undefined && labourAmountOverride !== ''
      ? round2(Math.max(0, Number(labourAmountOverride)))
      : condition === 'rejected'
      ? 0
      : autoLabour;

  const now = new Date().toISOString();

  let nextStatus = 'in_stock';
  let nextStage = String(stage || diamond.stage || 'Checked').trim();

  if (condition === 'damaged') {
    nextStatus = 'damaged';
    nextStage = 'Damaged / Hold';
  } else if (condition === 'rejected') {
    nextStatus = 'rejected';
    nextStage = 'Rejected';
  } else if (condition === 'rework') {
    nextStatus = 'in_stock';
    nextStage = 'Rework';
  } else if (markCompleted) {
    nextStatus = 'completed';
    nextStage = 'Completed';
  }

  diamond.currentWeight = finalJamaWt;
  diamond.status = nextStatus;
  diamond.assignedKarigarId = null;
  diamond.assignedAt = null;
  diamond.stage = nextStage;
  diamond.pieces = Math.max(1, Number(pieces || diamond.pieces || 1));
  diamond.updatedAt = now;

  const tx = {
    id: makeId('tx'),
    txNo: generateTxNo(db),
    diamondId: diamond.id,
    barcode: diamond.barcode,
    kapanNo: diamond.kapanNo,
    lotNo: diamond.lotNo,
    shape: diamond.shape,
    karigarId: karigar.id,
    karigarName: karigar.name,
    karigarCode: karigar.code,
    type: 'jama',
    stage: nextStage,
    returnCondition: condition,
    issueWeight: issueWt,
    jamaWeight: finalJamaWt,
    weightLoss: loss,
    lossPercent,
    ratePerCarat: appliedRate,
    majuriSlabLabel: roughMajuri.slabLabel,
    majuriWeightBasis: roughWt,
    roughWeight: diamond.roughWeight,
    labourAmount,
    pieces: Number(pieces || diamond.pieces || 1),
    operatorName: req.user.name,
    notes: String(notes || '').trim(),
    createdAt: now,
  };

  db.transactions.unshift(tx);
  await saveDb(db);

  res.status(201).json({
    message: `Return Jama saved for ${diamond.barcode} from ${karigar.name} (Loss: ${loss} ct • ${condition.toUpperCase()}).`,
    diamond: enrichDiamond(diamond, db),
    transaction: tx,
    receipt: {
      companyName: db.settings.companyName,
      companyCity: db.settings.defaultCity || 'Surat',
      ...tx,
      newStatus: nextStatus,
    },
  });
});

// ─── HPHT Issue & HPHT Jama Routes ──────────────────────────────────────
app.post('/api/transactions/hpht-issue', requireAuth, async (req, res) => {
  const { diamondId, barcode, hphtParty, karigarId, issueWeight, pieces, notes } = req.body || {};
  const db = getDb();

  const diamond = diamondId
    ? db.diamonds.find((d) => d.id === diamondId)
    : db.diamonds.find((d) => d.barcode.toUpperCase() === String(barcode || '').trim().toUpperCase());
  if (!diamond) return res.status(404).json({ error: 'Diamond packet not found.' });

  const karigar = karigarId ? db.karigars.find((k) => k.id === karigarId) : null;
  const partyName = String(hphtParty || (karigar ? karigar.name : 'HPHT Lab')).trim();
  const wt =
    issueWeight !== undefined && issueWeight !== ''
      ? round3(issueWeight)
      : round3(diamond.currentWeight ?? diamond.expectedWeight ?? diamond.roughWeight);
  if (!wt || wt <= 0) {
    return res.status(400).json({ error: 'HPHT Issue weight must be greater than 0.' });
  }

  const now = new Date().toISOString();
  diamond.status = 'with_hpht';
  diamond.stage = 'HPHT';
  diamond.hphtParty = partyName;
  diamond.assignedKarigarId = karigar ? karigar.id : null;
  diamond.assignedAt = now;
  diamond.lastIssueWeight = wt;
  diamond.updatedAt = now;

  const tx = {
    id: makeId('tx'),
    txNo: generateTxNo(db),
    diamondId: diamond.id,
    barcode: diamond.barcode,
    kapanNo: diamond.kapanNo,
    lotNo: diamond.lotNo,
    shape: diamond.shape,
    karigarId: karigar ? karigar.id : null,
    karigarName: partyName,
    karigarCode: karigar ? karigar.code : 'HPHT',
    type: 'hpht_issue',
    stage: 'HPHT Issue',
    issueWeight: wt,
    jamaWeight: null,
    weightLoss: 0,
    pieces: Number(pieces || diamond.pieces || 1),
    operatorName: req.user.name,
    notes: String(notes || '').trim(),
    createdAt: now,
  };

  db.transactions.unshift(tx);
  await saveDb(db);

  res.status(201).json({
    message: `${diamond.barcode} issued to HPHT (${partyName}).`,
    diamond: enrichDiamond(diamond, db),
    transaction: tx,
  });
});

app.post('/api/transactions/hpht-jama', requireAuth, async (req, res) => {
  const {
    diamondId,
    barcode,
    hphtParty,
    karigarId,
    jamaWeight,
    pieces,
    returnCondition = 'ok',
    markCompleted,
    notes,
  } = req.body || {};
  const db = getDb();

  const diamond = diamondId
    ? db.diamonds.find((d) => d.id === diamondId)
    : db.diamonds.find((d) => d.barcode.toUpperCase() === String(barcode || '').trim().toUpperCase());
  if (!diamond) return res.status(404).json({ error: 'Diamond packet not found.' });

  const finalJamaWt = round3(jamaWeight);
  if (!finalJamaWt || finalJamaWt <= 0) {
    return res.status(400).json({ error: 'Please enter valid HPHT Jama weight (carats > 0).' });
  }

  const issueWt = round3(diamond.lastIssueWeight || diamond.currentWeight || diamond.expectedWeight || finalJamaWt);
  if (finalJamaWt > issueWt + 0.001) {
    return res.status(400).json({
      error: `HPHT Jama weight (${finalJamaWt} ct) cannot exceed issued weight (${issueWt} ct).`,
    });
  }

  const validConditions = ['ok', 'rework', 'damaged', 'rejected'];
  const condition = validConditions.includes(String(returnCondition).toLowerCase())
    ? String(returnCondition).toLowerCase()
    : 'ok';

  const karigar = karigarId ? db.karigars.find((k) => k.id === karigarId) : null;
  const partyName = String(hphtParty || diamond.hphtParty || (karigar ? karigar.name : 'HPHT Lab')).trim();
  const loss = round3(Math.max(0, issueWt - finalJamaWt));
  const lossPercent = issueWt > 0 ? round2((loss / issueWt) * 100) : 0;
  const now = new Date().toISOString();

  let nextStatus = 'in_stock';
  let nextStage = 'HPHT Done';
  if (condition === 'damaged') {
    nextStatus = 'damaged';
    nextStage = 'Damaged / Hold';
  } else if (condition === 'rejected') {
    nextStatus = 'rejected';
    nextStage = 'Rejected';
  } else if (condition === 'rework') {
    nextStatus = 'in_stock';
    nextStage = 'Rework';
  } else if (markCompleted) {
    nextStatus = 'completed';
    nextStage = 'Completed';
  }

  diamond.currentWeight = finalJamaWt;
  diamond.status = nextStatus;
  diamond.stage = nextStage;
  diamond.hphtParty = null;
  diamond.assignedKarigarId = null;
  diamond.assignedAt = null;
  diamond.pieces = Math.max(1, Number(pieces || diamond.pieces || 1));
  diamond.updatedAt = now;

  const tx = {
    id: makeId('tx'),
    txNo: generateTxNo(db),
    diamondId: diamond.id,
    barcode: diamond.barcode,
    kapanNo: diamond.kapanNo,
    lotNo: diamond.lotNo,
    shape: diamond.shape,
    karigarId: karigar ? karigar.id : null,
    karigarName: partyName,
    karigarCode: karigar ? karigar.code : 'HPHT',
    type: 'hpht_jama',
    stage: nextStage,
    returnCondition: condition,
    issueWeight: issueWt,
    jamaWeight: finalJamaWt,
    weightLoss: loss,
    lossPercent,
    ratePerCarat: 0,
    labourAmount: 0,
    pieces: Number(pieces || diamond.pieces || 1),
    operatorName: req.user.name,
    notes: String(notes || '').trim(),
    createdAt: now,
  };

  db.transactions.unshift(tx);
  await saveDb(db);

  res.status(201).json({
    message: `HPHT Jama saved for ${diamond.barcode} (${partyName} • Loss: ${loss} ct).`,
    diamond: enrichDiamond(diamond, db),
    transaction: tx,
    receipt: {
      companyName: db.settings.companyName,
      companyCity: db.settings.defaultCity || 'Surat',
      ...tx,
      newStatus: nextStatus,
    },
  });
});

app.get('/api/transactions/recent', requireAuth, (req, res) => {
  const db = getDb();
  const limit = Math.min(100, Number(req.query.limit || 25));
  const list = db.transactions
    .slice()
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, limit);
  res.json({ transactions: list });
});

app.get('/api/transactions/:id/receipt', requireAuth, (req, res) => {
  const db = getDb();
  const tx = db.transactions.find((t) => t.id === req.params.id);
  if (!tx) return res.status(404).json({ error: 'Transaction not found.' });
  const diamond = db.diamonds.find((d) => d.id === tx.diamondId);
  const karigar = db.karigars.find((k) => k.id === tx.karigarId);
  res.json({
    receipt: {
      companyName: db.settings.companyName,
      companyCity: db.settings.defaultCity || 'Surat',
      kapanNo: diamond?.kapanNo || tx.kapanNo || '',
      lotNo: diamond?.lotNo || tx.lotNo || '',
      shape: diamond?.shape || tx.shape || '',
      karigarCode: karigar?.code || tx.karigarCode || '',
      returnCondition: tx.returnCondition || 'ok',
      lossPercent:
        tx.lossPercent ??
        (tx.issueWeight > 0 ? round2(((tx.weightLoss || 0) / tx.issueWeight) * 100) : 0),
      ratePerCarat: tx.ratePerCarat ?? Number(karigar?.ratePerCarat || 0),
      labourAmount: tx.labourAmount ?? 0,
      newStatus: diamond?.status || 'in_stock',
      ...tx,
    },
  });
});

app.get('/api/transactions', requireAuth, requireAdmin, (req, res) => {
  const db = getDb();
  const { type, karigarId, search, date } = req.query;
  let list = db.transactions.slice();

  if (type && type !== 'all') {
    list = list.filter((t) => t.type === type);
  }
  if (karigarId && karigarId !== 'all') {
    list = list.filter((t) => t.karigarId === karigarId);
  }
  if (date) {
    list = list.filter((t) => t.createdAt.slice(0, 10) === String(date));
  }
  if (search && String(search).trim()) {
    const q = String(search).trim().toLowerCase();
    list = list.filter(
      (t) =>
        t.barcode.toLowerCase().includes(q) ||
        t.karigarName.toLowerCase().includes(q) ||
        t.txNo.toLowerCase().includes(q) ||
        (t.notes || '').toLowerCase().includes(q)
    );
  }

  list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  res.json({ transactions: list });
});

// ─── Admin Dashboard, Users, Settings & Backup ──────────────────────────
app.get('/api/admin/dashboard', requireAuth, requireAdmin, (_req, res) => {
  const db = getDb();
  const today = new Date();

  const totalPackets = db.diamonds.length;
  const inStockCount = db.diamonds.filter((d) => d.status === 'in_stock').length;
  const withKarigarCount = db.diamonds.filter((d) => d.status === 'with_karigar').length;
  const withHphtCount = db.diamonds.filter((d) => d.status === 'with_hpht').length;
  const completedCount = db.diamonds.filter((d) => d.status === 'completed').length;
  const damagedCount = db.diamonds.filter((d) => d.status === 'damaged').length;
  const rejectedCount = db.diamonds.filter((d) => d.status === 'rejected').length;

  const totalRoughCarats = round3(db.diamonds.reduce((s, d) => s + Number(d.roughWeight || 0), 0));
  const totalEstimatedMajuri = round2(
    db.diamonds.reduce(
      (s, d) =>
        s + calculateMajuri(d.roughWeight, getSlabsForVepari(db, d.vepariId)).totalMajuri,
      0
    )
  );
  const totalExpectedCarats = round3(
    db.diamonds.reduce((s, d) => s + Number(d.expectedWeight ?? d.currentWeight ?? 0), 0)
  );
  const totalCurrentCarats = totalExpectedCarats;
  const withKarigarCarats = round3(
    db.diamonds
      .filter((d) => d.status === 'with_karigar')
      .reduce((s, d) => s + Number(d.currentWeight || 0), 0)
  );

  const todayIssueCount = db.transactions.filter(
    (t) => t.type === 'issue' && isSameLocalDay(t.createdAt, today)
  ).length;
  const todayJamaCount = db.transactions.filter(
    (t) => t.type === 'jama' && isSameLocalDay(t.createdAt, today)
  ).length;

  const totalJamaTxs = db.transactions.filter((t) => t.type === 'jama');
  const totalLossWeight = round3(totalJamaTxs.reduce((s, t) => s + Number(t.weightLoss || 0), 0));
  const totalLabourAmount = round2(totalJamaTxs.reduce((s, t) => s + Number(t.labourAmount || 0), 0));
  const todayLabourAmount = round2(
    totalJamaTxs
      .filter((t) => isSameLocalDay(t.createdAt, today))
      .reduce((s, t) => s + Number(t.labourAmount || 0), 0)
  );
  const totalIssueForJama = round3(totalJamaTxs.reduce((s, t) => s + Number(t.issueWeight || 0), 0));
  const avgLossPercent =
    totalIssueForJama > 0 ? Math.round((totalLossWeight / totalIssueForJama) * 10000) / 100 : 0;

  const stageCounts = {};
  for (const d of db.diamonds) {
    stageCounts[d.stage] = (stageCounts[d.stage] || 0) + 1;
  }

  const karigarSummary = db.karigars
    .map((k) => enrichKarigar(k, db))
    .sort((a, b) => b.pendingWeight - a.pendingWeight);

  const recentTransactions = db.transactions
    .slice()
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 10);

  res.json({
    metrics: {
      totalPackets,
      inStockCount,
      withKarigarCount,
      withHphtCount,
      completedCount,
      damagedCount,
      rejectedCount,
      totalRoughCarats,
      totalExpectedCarats,
      totalCurrentCarats,
      withKarigarCarats,
      todayIssueCount,
      todayJamaCount,
      totalLossWeight,
      totalLabourAmount,
      todayLabourAmount,
      totalEstimatedMajuri,
      avgLossPercent,
      activeKarigars: db.karigars.filter((k) => k.active).length,
    },
    majuriSlabs: getMajuriSlabs(db),
    shapes: getShapes(db),
    veparis: getVeparis(db),
    stageCounts: Object.entries(stageCounts).map(([stage, count]) => ({ stage, count })),
    karigarSummary,
    recentTransactions,
  });
});

// ─── Karigar Production Report (Ketla Hira Banavya) ─────────────────────
app.get('/api/admin/reports/karigars', requireAuth, requireAdmin, (req, res) => {
  const db = getDb();
  const { from, to, karigarId } = req.query;

  let jamaTxs = db.transactions.filter((t) => t.type === 'jama');
  if (from) {
    jamaTxs = jamaTxs.filter((t) => t.createdAt.slice(0, 10) >= String(from));
  }
  if (to) {
    jamaTxs = jamaTxs.filter((t) => t.createdAt.slice(0, 10) <= String(to));
  }
  if (karigarId && karigarId !== 'all') {
    jamaTxs = jamaTxs.filter((t) => t.karigarId === karigarId);
  }

  const targetKarigars =
    karigarId && karigarId !== 'all'
      ? db.karigars.filter((k) => k.id === karigarId)
      : db.karigars;

  const rows = targetKarigars.map((k) => {
    const kTxs = jamaTxs.filter((t) => t.karigarId === k.id);
    const totalDiamondsMade = kTxs.length;
    const totalPiecesMade = kTxs.reduce((s, t) => s + Number(t.pieces || 1), 0);
    const okCount = kTxs.filter((t) => !t.returnCondition || t.returnCondition === 'ok').length;
    const reworkCount = kTxs.filter((t) => t.returnCondition === 'rework').length;
    const damagedCount = kTxs.filter((t) => t.returnCondition === 'damaged').length;
    const rejectedCount = kTxs.filter((t) => t.returnCondition === 'rejected').length;
    const totalIssueWeight = round3(kTxs.reduce((s, t) => s + Number(t.issueWeight || 0), 0));
    const totalReturnWeight = round3(kTxs.reduce((s, t) => s + Number(t.jamaWeight || 0), 0));
    const totalLossWeight = round3(kTxs.reduce((s, t) => s + Number(t.weightLoss || 0), 0));
    const lossPercent = totalIssueWeight > 0 ? round2((totalLossWeight / totalIssueWeight) * 100) : 0;
    const totalLabourAmount = round2(kTxs.reduce((s, t) => s + Number(t.labourAmount || 0), 0));
    const pendingCount = db.diamonds.filter(
      (d) => d.status === 'with_karigar' && d.assignedKarigarId === k.id
    ).length;

    return {
      karigarId: k.id,
      karigarCode: k.code,
      karigarName: k.name,
      department: k.department,
      active: k.active,
      totalDiamondsMade,
      totalPiecesMade,
      okCount,
      reworkCount,
      damagedCount,
      rejectedCount,
      totalIssueWeight,
      totalReturnWeight,
      totalLossWeight,
      lossPercent,
      totalLabourAmount,
      pendingCount,
    };
  });

  rows.sort((a, b) => b.totalDiamondsMade - a.totalDiamondsMade || b.totalLabourAmount - a.totalLabourAmount);

  const totalIssueAll = round3(rows.reduce((s, r) => s + r.totalIssueWeight, 0));
  const totalLossAll = round3(rows.reduce((s, r) => s + r.totalLossWeight, 0));

  const totals = {
    totalDiamondsMade: rows.reduce((s, r) => s + r.totalDiamondsMade, 0),
    totalPiecesMade: rows.reduce((s, r) => s + r.totalPiecesMade, 0),
    okCount: rows.reduce((s, r) => s + r.okCount, 0),
    reworkCount: rows.reduce((s, r) => s + r.reworkCount, 0),
    damagedCount: rows.reduce((s, r) => s + r.damagedCount, 0),
    rejectedCount: rows.reduce((s, r) => s + r.rejectedCount, 0),
    totalIssueWeight: totalIssueAll,
    totalReturnWeight: round3(rows.reduce((s, r) => s + r.totalReturnWeight, 0)),
    totalLossWeight: totalLossAll,
    lossPercent: totalIssueAll > 0 ? round2((totalLossAll / totalIssueAll) * 100) : 0,
    totalLabourAmount: round2(rows.reduce((s, r) => s + r.totalLabourAmount, 0)),
    pendingCount: rows.reduce((s, r) => s + r.pendingCount, 0),
  };

  const recentCompleted = jamaTxs
    .slice()
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 100);

  res.json({ rows, totals, recentCompleted });
});

// ─── Monthly Vepari Billing Report (Ketla Paisa Levana) ──────────────────
app.get('/api/admin/reports/vepari-billing', requireAuth, requireAdmin, (req, res) => {
  const db = getDb();
  const { month, vepariId } = req.query; // month format: YYYY-MM or 'all'

  let items = db.diamonds.slice();
  if (month && month !== 'all') {
    items = items.filter((d) => String(d.createdAt || '').slice(0, 7) === String(month));
  }
  if (vepariId && vepariId !== 'all') {
    items = items.filter((d) => (d.vepariId || 'vep-default') === vepariId);
  }

  const enrichedPackets = items
    .map((d) => enrichDiamond(d, db))
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  const targetVeparis =
    vepariId && vepariId !== 'all'
      ? getVeparis(db).filter((v) => v.id === vepariId)
      : getVeparis(db);

  const rows = targetVeparis.map((v) => {
    const vPackets = enrichedPackets.filter((p) => p.vepariId === v.id);
    const totalRoughWeight = round3(vPackets.reduce((s, p) => s + Number(p.roughWeight || 0), 0));
    const totalExpectedWeight = round3(
      vPackets.reduce((s, p) => s + Number(p.expectedWeight || 0), 0)
    );
    const totalVepariAmount = round2(
      vPackets.reduce((s, p) => s + Number(p.vepariAmount || 0), 0)
    );
    const avgRate =
      totalRoughWeight > 0 ? round2(totalVepariAmount / totalRoughWeight) : 0;
    return {
      vepariId: v.id,
      vepariName: v.name,
      city: v.city || '',
      phone: v.phone || '',
      packetCount: vPackets.length,
      totalPieces: vPackets.reduce((s, p) => s + Number(p.pieces || 1), 0),
      totalRoughWeight,
      totalExpectedWeight,
      avgRate,
      totalVepariAmount,
    };
  });

  rows.sort((a, b) => b.totalVepariAmount - a.totalVepariAmount || b.packetCount - a.packetCount);

  const totalRoughAll = round3(rows.reduce((s, r) => s + r.totalRoughWeight, 0));
  const totalAmountAll = round2(rows.reduce((s, r) => s + r.totalVepariAmount, 0));
  const totals = {
    packetCount: rows.reduce((s, r) => s + r.packetCount, 0),
    totalPieces: rows.reduce((s, r) => s + r.totalPieces, 0),
    totalRoughWeight: totalRoughAll,
    totalExpectedWeight: round3(rows.reduce((s, r) => s + r.totalExpectedWeight, 0)),
    avgRate: totalRoughAll > 0 ? round2(totalAmountAll / totalRoughAll) : 0,
    totalVepariAmount: totalAmountAll,
  };

  res.json({ rows, totals, packets: enrichedPackets });
});

app.get('/api/admin/users', requireAuth, requireAdmin, (_req, res) => {
  const db = getDb();
  res.json({ users: db.users.map(sanitizeUser) });
});

app.post('/api/admin/users', requireAuth, requireAdmin, async (req, res) => {
  const { username, name, password, role } = req.body || {};
  if (!username || !password || !name) {
    return res.status(400).json({ error: 'Name, username, and password are required.' });
  }
  const db = getDb();
  const cleanUser = String(username).trim().toLowerCase();
  if (db.users.some((u) => u.username.toLowerCase() === cleanUser)) {
    return res.status(409).json({ error: `Username "${cleanUser}" already exists.` });
  }

  const user = {
    id: makeId('usr'),
    username: cleanUser,
    name: String(name).trim(),
    role: role === 'admin' ? 'admin' : 'operator',
    passwordHash: bcrypt.hashSync(String(password), 10),
    active: true,
    createdAt: new Date().toISOString(),
  };
  db.users.push(user);
  await saveDb(db);
  res.status(201).json({ user: sanitizeUser(user) });
});

app.patch('/api/admin/users/:id', requireAuth, requireAdmin, async (req, res) => {
  const db = getDb();
  const idx = db.users.findIndex((u) => u.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'User not found.' });

  const { name, active, password, role } = req.body || {};
  if (name !== undefined) db.users[idx].name = String(name).trim();
  if (active !== undefined) {
    if (db.users[idx].id === req.user.sub && !active) {
      return res.status(400).json({ error: 'You cannot disable your own admin account.' });
    }
    db.users[idx].active = Boolean(active);
  }
  if (role === 'admin' || role === 'operator') db.users[idx].role = role;
  if (password && String(password).length >= 4) {
    db.users[idx].passwordHash = bcrypt.hashSync(String(password), 10);
  }
  await saveDb(db);
  res.json({ user: sanitizeUser(db.users[idx]) });
});

app.delete('/api/admin/users/:id', requireAuth, requireAdmin, async (req, res) => {
  const db = getDb();
  if (req.params.id === req.user.sub) {
    return res.status(400).json({ error: 'You cannot delete your own account.' });
  }
  const idx = db.users.findIndex((u) => u.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'User not found.' });
  db.users.splice(idx, 1);
  await saveDb(db);
  res.json({ ok: true });
});

app.get('/api/admin/settings', requireAuth, requireAdmin, (_req, res) => {
  const db = getDb();
  res.json({ settings: db.settings });
});

app.put('/api/admin/settings', requireAuth, requireAdmin, async (req, res) => {
  const db = getDb();
  const {
    companyName,
    companyPhone,
    companyTagline,
    barcodePrefix,
    defaultCity,
    allowOperatorCreatePacket,
    majuriSlabs,
  } = req.body || {};
  if (companyName !== undefined) db.settings.companyName = String(companyName).trim() || 'MK Diamond';
  if (companyPhone !== undefined) db.settings.companyPhone = String(companyPhone).trim() || '9033718186';
  if (companyTagline !== undefined) db.settings.companyTagline = String(companyTagline).trim();
  if (barcodePrefix !== undefined) {
    db.settings.barcodePrefix =
      String(barcodePrefix).trim().toUpperCase().replace(/[^A-Z0-9]/g, '') || 'MDD';
  }
  if (defaultCity !== undefined) db.settings.defaultCity = String(defaultCity).trim();
  if (allowOperatorCreatePacket !== undefined) {
    db.settings.allowOperatorCreatePacket = Boolean(allowOperatorCreatePacket);
  }
  if (Array.isArray(majuriSlabs) && majuriSlabs.length > 0) {
    db.settings.majuriSlabs = majuriSlabs
      .map((s, idx) => {
        const minCarat = Number(s.minCarat ?? 0);
        const maxCarat =
          s.maxCarat === null || s.maxCarat === '' || s.maxCarat === undefined
            ? null
            : Number(s.maxCarat);
        const ratePerCarat = Number(s.ratePerCarat ?? 0);
        return {
          id: s.id || `slab-${idx + 1}`,
          minCarat,
          maxCarat,
          ratePerCarat,
          label:
            maxCarat === null
              ? `${minCarat.toFixed(2)} ct & Up`
              : `${minCarat.toFixed(2)} to ${maxCarat.toFixed(2)} ct`,
        };
      })
      .sort((a, b) => a.minCarat - b.minCarat);
  }
  await saveDb(db);
  res.json({ settings: db.settings });
});

app.get('/api/admin/backup', requireAuth, requireAdmin, (_req, res) => {
  const db = getDb();
  const safeExport = {
    exportedAt: new Date().toISOString(),
    settings: db.settings,
    karigars: db.karigars,
    diamonds: db.diamonds,
    transactions: db.transactions,
  };
  res.setHeader('Content-Type', 'application/json');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="md-diamond-backup-${new Date().toISOString().slice(0, 10)}.json"`
  );
  res.send(JSON.stringify(safeExport, null, 2));
});

app.post('/api/admin/reset-demo', requireAuth, requireAdmin, async (_req, res) => {
  await resetDb();
  res.json({ ok: true, message: 'Demo database has been reset.' });
});

// ─── Serve Built React App (Local / Self-hosted / Render / Docker) ──────
const clientDist = path.join(__dirname, '..', 'client', 'dist');
if (!process.env.VERCEL && fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

app.use((err, _req, res, _next) => {
  console.error('Unhandled API error:', err);
  res.status(500).json({ error: err?.message || 'Internal server error' });
});

if (!process.env.VERCEL) {
  app.listen(PORT, HOST, () => {
    console.log(`💎 MK Diamond server running on http://${HOST}:${PORT}`);
    console.log(`📦 Storage: ${getStorageInfo().storage.toUpperCase()} (${getDbPath()})`);
  });
}

export default app;
