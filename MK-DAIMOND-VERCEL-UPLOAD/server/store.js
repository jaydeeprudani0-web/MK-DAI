import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import bcrypt from 'bcryptjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : process.env.VERCEL
  ? path.join('/tmp', 'md-diamond-data')
  : path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'md-diamond.json');

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export const DEFAULT_MAJURI_SLABS = [
  { id: 'slab-1', minCarat: 0.99, maxCarat: 1.99, ratePerCarat: 1100, label: '0.99 to 1.99 ct' },
  { id: 'slab-2', minCarat: 2.0, maxCarat: 3.99, ratePerCarat: 900, label: '2.00 to 3.99 ct' },
  { id: 'slab-3', minCarat: 4.0, maxCarat: 5.99, ratePerCarat: 700, label: '4.00 to 5.99 ct' },
  { id: 'slab-4', minCarat: 6.0, maxCarat: 8.99, ratePerCarat: 600, label: '6.00 to 8.99 ct' },
  { id: 'slab-5', minCarat: 9.0, maxCarat: null, ratePerCarat: 500, label: '9.00 ct & Up' },
];

export function createSeedData() {
  const now = new Date();
  const iso = (hoursAgo = 0) => new Date(now.getTime() - hoursAgo * 3600 * 1000).toISOString();

  return {
    settings: {
      companyName: 'MD Diamond',
      companyTagline: 'Diamond Packet, Barcode & Karigar Jama System',
      barcodePrefix: 'MDD',
      defaultCity: 'Surat',
      allowOperatorCreatePacket: true,
      nextPacketSeq: 9,
      nextTxSeq: 7,
      majuriSlabs: DEFAULT_MAJURI_SLABS.map((s) => ({ ...s })),
    },
    users: [
      {
        id: 'usr-admin-1',
        username: 'admin',
        name: 'MD Admin (Owner)',
        role: 'admin',
        passwordHash: bcrypt.hashSync('admin123', 10),
        active: true,
        createdAt: iso(240),
      },
      {
        id: 'usr-op-1',
        username: 'operator',
        name: 'Ramesh Patel (Operator)',
        role: 'operator',
        passwordHash: bcrypt.hashSync('op123', 10),
        active: true,
        createdAt: iso(180),
      },
    ],
    karigars: [
      {
        id: 'krg-1',
        code: 'KRG-01',
        name: 'Maheshbhai Vaghasiya',
        phone: '98250 11223',
        department: 'Ghat',
        ratePerCarat: 420,
        active: true,
        notes: 'Senior ghat karigar',
        createdAt: iso(200),
      },
      {
        id: 'krg-2',
        code: 'KRG-02',
        name: 'Sureshbhai Kakadiya',
        phone: '98250 44556',
        department: 'Polish',
        ratePerCarat: 650,
        active: true,
        notes: 'Round & Princess polish specialist',
        createdAt: iso(190),
      },
      {
        id: 'krg-3',
        code: 'KRG-03',
        name: 'Jigneshbhai Savaliya',
        phone: '98791 77889',
        department: 'Table',
        ratePerCarat: 380,
        active: true,
        notes: 'High accuracy table work',
        createdAt: iso(175),
      },
      {
        id: 'krg-4',
        code: 'KRG-04',
        name: 'Dineshbhai Radadiya',
        phone: '99099 33445',
        department: 'Sarin',
        ratePerCarat: 300,
        active: true,
        notes: 'Galaxy & Sarin marking',
        createdAt: iso(160),
      },
      {
        id: 'krg-5',
        code: 'KRG-05',
        name: 'Bharatbhai Limbasiya',
        phone: '98251 66770',
        department: 'Blocking',
        ratePerCarat: 480,
        active: true,
        notes: 'Blocking & crown',
        createdAt: iso(150),
      },
    ],
    diamonds: [
      {
        id: 'dm-1',
        barcode: 'MDD-2026-0001',
        kapanNo: 'KP-104',
        lotNo: 'L-12',
        jangadNo: 'J-401',
        shape: 'Round',
        roughWeight: 2.45,
        currentWeight: 2.45,
        pieces: 1,
        color: 'E',
        clarity: 'VVS1',
        cut: 'EX',
        polishGrade: 'EX',
        symmetry: 'EX',
        stage: 'Ready for Issue',
        status: 'in_stock',
        assignedKarigarId: null,
        assignedAt: null,
        lastIssueWeight: null,
        notes: 'Clean rough, priority GIA lot',
        createdAt: iso(72),
        updatedAt: iso(24),
      },
      {
        id: 'dm-2',
        barcode: 'MDD-2026-0002',
        kapanNo: 'KP-104',
        lotNo: 'L-14',
        jangadNo: 'J-402',
        shape: 'Princess',
        roughWeight: 1.88,
        currentWeight: 1.42,
        pieces: 1,
        color: 'F',
        clarity: 'VVS2',
        cut: 'VG',
        polishGrade: 'EX',
        symmetry: 'VG',
        stage: 'Polish',
        status: 'with_karigar',
        assignedKarigarId: 'krg-2',
        assignedAt: iso(10),
        lastIssueWeight: 1.42,
        notes: 'Issued for final polish',
        createdAt: iso(70),
        updatedAt: iso(10),
      },
      {
        id: 'dm-3',
        barcode: 'MDD-2026-0003',
        kapanNo: 'KP-105',
        lotNo: 'L-03',
        jangadNo: 'J-405',
        shape: 'Oval',
        roughWeight: 3.12,
        currentWeight: 2.25,
        pieces: 1,
        color: 'D',
        clarity: 'IF',
        cut: 'EX',
        polishGrade: 'EX',
        symmetry: 'EX',
        stage: 'Ghat',
        status: 'with_karigar',
        assignedKarigarId: 'krg-1',
        assignedAt: iso(6),
        lastIssueWeight: 2.25,
        notes: 'High value oval packet',
        createdAt: iso(60),
        updatedAt: iso(6),
      },
      {
        id: 'dm-4',
        barcode: 'MDD-2026-0004',
        kapanNo: 'KP-105',
        lotNo: 'L-08',
        jangadNo: 'J-406',
        shape: 'Emerald',
        roughWeight: 1.56,
        currentWeight: 0.94,
        pieces: 1,
        color: 'G',
        clarity: 'VS1',
        cut: 'VG',
        polishGrade: 'VG',
        symmetry: 'VG',
        stage: 'Completed',
        status: 'completed',
        assignedKarigarId: null,
        assignedAt: null,
        lastIssueWeight: 0.98,
        notes: 'Final checking passed & jama in office vault',
        createdAt: iso(55),
        updatedAt: iso(4),
      },
      {
        id: 'dm-5',
        barcode: 'MDD-2026-0005',
        kapanNo: 'KP-106',
        lotNo: 'L-01',
        jangadNo: 'J-410',
        shape: 'Round',
        roughWeight: 0.96,
        currentWeight: 0.96,
        pieces: 2,
        color: 'F',
        clarity: 'VS2',
        cut: 'EX',
        polishGrade: 'VG',
        symmetry: 'EX',
        stage: 'Sarin',
        status: 'in_stock',
        assignedKarigarId: null,
        assignedAt: null,
        lastIssueWeight: null,
        notes: 'Twin rough parcel ready for Sarin',
        createdAt: iso(40),
        updatedAt: iso(20),
      },
      {
        id: 'dm-6',
        barcode: 'MDD-2026-0006',
        kapanNo: 'KP-106',
        lotNo: 'L-04',
        jangadNo: 'J-411',
        shape: 'Cushion',
        roughWeight: 2.08,
        currentWeight: 1.58,
        pieces: 1,
        color: 'E',
        clarity: 'VS1',
        cut: 'EX',
        polishGrade: 'EX',
        symmetry: 'VG',
        stage: 'Table',
        status: 'with_karigar',
        assignedKarigarId: 'krg-3',
        assignedAt: iso(5),
        lastIssueWeight: 1.58,
        notes: 'Handle table carefully',
        createdAt: iso(36),
        updatedAt: iso(5),
      },
      {
        id: 'dm-7',
        barcode: 'MDD-2026-0007',
        kapanNo: 'KP-107',
        lotNo: 'L-02',
        jangadNo: 'J-415',
        shape: 'Pear',
        roughWeight: 1.75,
        currentWeight: 1.75,
        pieces: 1,
        color: 'H',
        clarity: 'SI1',
        cut: 'GD',
        polishGrade: 'VG',
        symmetry: 'GD',
        stage: 'Ready for Issue',
        status: 'in_stock',
        assignedKarigarId: null,
        assignedAt: null,
        lastIssueWeight: null,
        notes: 'New packet added today',
        createdAt: iso(12),
        updatedAt: iso(12),
      },
      {
        id: 'dm-8',
        barcode: 'MDD-2026-0008',
        kapanNo: 'KP-107',
        lotNo: 'L-05',
        jangadNo: 'J-416',
        shape: 'Radiant',
        roughWeight: 2.80,
        currentWeight: 2.10,
        pieces: 1,
        color: 'D',
        clarity: 'VVS2',
        cut: 'EX',
        polishGrade: 'EX',
        symmetry: 'EX',
        stage: 'Blocking',
        status: 'with_karigar',
        assignedKarigarId: 'krg-5',
        assignedAt: iso(3),
        lastIssueWeight: 2.10,
        notes: 'Blocking stage running',
        createdAt: iso(28),
        updatedAt: iso(3),
      },
    ],
    transactions: [
      {
        id: 'tx-1',
        txNo: 'TX-0001',
        diamondId: 'dm-4',
        barcode: 'MDD-2026-0004',
        karigarId: 'krg-1',
        karigarName: 'Maheshbhai Vaghasiya',
        type: 'issue',
        stage: 'Ghat',
        issueWeight: 1.56,
        jamaWeight: null,
        weightLoss: 0,
        pieces: 1,
        operatorName: 'Ramesh Patel (Operator)',
        notes: 'Issued for shaping/ghat',
        createdAt: iso(48),
      },
      {
        id: 'tx-2',
        txNo: 'TX-0002',
        diamondId: 'dm-4',
        barcode: 'MDD-2026-0004',
        karigarId: 'krg-1',
        karigarName: 'Maheshbhai Vaghasiya',
        type: 'jama',
        stage: 'Completed',
        issueWeight: 0.98,
        jamaWeight: 0.94,
        weightLoss: 0.04,
        pieces: 1,
        operatorName: 'Ramesh Patel (Operator)',
        notes: 'Final polish jama ok',
        createdAt: iso(4),
      },
      {
        id: 'tx-3',
        txNo: 'TX-0003',
        diamondId: 'dm-2',
        barcode: 'MDD-2026-0002',
        karigarId: 'krg-2',
        karigarName: 'Sureshbhai Kakadiya',
        type: 'issue',
        stage: 'Polish',
        issueWeight: 1.42,
        jamaWeight: null,
        weightLoss: 0,
        pieces: 1,
        operatorName: 'Ramesh Patel (Operator)',
        notes: 'Issued for final polish',
        createdAt: iso(10),
      },
      {
        id: 'tx-4',
        txNo: 'TX-0004',
        diamondId: 'dm-3',
        barcode: 'MDD-2026-0003',
        karigarId: 'krg-1',
        karigarName: 'Maheshbhai Vaghasiya',
        type: 'issue',
        stage: 'Ghat',
        issueWeight: 2.25,
        jamaWeight: null,
        weightLoss: 0,
        pieces: 1,
        operatorName: 'Ramesh Patel (Operator)',
        notes: 'Priority oval ghat',
        createdAt: iso(6),
      },
      {
        id: 'tx-5',
        txNo: 'TX-0005',
        diamondId: 'dm-6',
        barcode: 'MDD-2026-0006',
        karigarId: 'krg-3',
        karigarName: 'Jigneshbhai Savaliya',
        type: 'issue',
        stage: 'Table',
        issueWeight: 1.58,
        jamaWeight: null,
        weightLoss: 0,
        pieces: 1,
        operatorName: 'Ramesh Patel (Operator)',
        notes: 'Table alignment',
        createdAt: iso(5),
      },
      {
        id: 'tx-6',
        txNo: 'TX-0006',
        diamondId: 'dm-8',
        barcode: 'MDD-2026-0008',
        karigarId: 'krg-5',
        karigarName: 'Bharatbhai Limbasiya',
        type: 'issue',
        stage: 'Blocking',
        issueWeight: 2.10,
        jamaWeight: null,
        weightLoss: 0,
        pieces: 1,
        operatorName: 'Ramesh Patel (Operator)',
        notes: 'Blocking issued',
        createdAt: iso(3),
      },
    ],
  };
}

let dbCache = null;

export function loadDb() {
  ensureDataDir();
  if (!fs.existsSync(DB_FILE)) {
    const seed = createSeedData();
    saveDb(seed);
    dbCache = seed;
    return dbCache;
  }
  const raw = fs.readFileSync(DB_FILE, 'utf-8');
  dbCache = JSON.parse(raw);
  if (!dbCache.settings) dbCache.settings = {};
  if (!Array.isArray(dbCache.settings.majuriSlabs) || dbCache.settings.majuriSlabs.length === 0) {
    dbCache.settings.majuriSlabs = DEFAULT_MAJURI_SLABS.map((s) => ({ ...s }));
    saveDb(dbCache);
  }
  return dbCache;
}

export function getDb() {
  if (!dbCache) {
    return loadDb();
  }
  return dbCache;
}

export function saveDb(data = dbCache) {
  ensureDataDir();
  const tmpFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpFile, DB_FILE);
  dbCache = data;
}

export function resetDb() {
  const seed = createSeedData();
  saveDb(seed);
  return seed;
}

export function getDbPath() {
  return DB_FILE;
}
