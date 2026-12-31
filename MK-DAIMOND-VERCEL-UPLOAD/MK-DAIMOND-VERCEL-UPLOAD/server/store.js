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

export const DEFAULT_SHAPES = [
  'Oval',
  'Cusion',
  'MQ',
  'PE',
  'ST.PE',
  'ST.OVL',
  'ST.MQ',
  'ST.CU',
  'P.C',
  'Rediant',
  'Rose',
  'Round',
  'Uniqe',
];

export function createSeedData() {
  const now = new Date().toISOString();

  return {
    settings: {
      companyName: 'MD Diamond',
      companyTagline: 'Diamond Packet, Barcode & Karigar Jama System',
      barcodePrefix: '',
      defaultCity: 'Surat',
      allowOperatorCreatePacket: true,
      nextPacketSeq: 100001,
      nextTxSeq: 1,
      majuriSlabs: DEFAULT_MAJURI_SLABS.map((s) => ({ ...s })),
      shapes: DEFAULT_SHAPES.slice(),
    },
    veparis: [
      {
        id: 'vep-default',
        name: 'MD Diamond (Default)',
        phone: '',
        city: 'Surat',
        notes: 'Default company majuri rate slabs',
        isDefault: true,
        majuriSlabs: DEFAULT_MAJURI_SLABS.map((s) => ({ ...s })),
        createdAt: now,
      },
    ],
    users: [
      {
        id: 'usr-admin-1',
        username: 'admin',
        name: 'Admin',
        role: 'admin',
        passwordHash: bcrypt.hashSync('admin123', 10),
        active: true,
        createdAt: now,
      },
      {
        id: 'usr-op-1',
        username: 'operator',
        name: 'Staff Operator',
        role: 'operator',
        passwordHash: bcrypt.hashSync('op123', 10),
        active: true,
        createdAt: now,
      },
    ],
    karigars: [],
    diamonds: [],
    transactions: [],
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
  let migrated = false;
  if (!dbCache.settings) {
    dbCache.settings = {};
    migrated = true;
  }
  if (!Array.isArray(dbCache.settings.majuriSlabs) || dbCache.settings.majuriSlabs.length === 0) {
    dbCache.settings.majuriSlabs = DEFAULT_MAJURI_SLABS.map((s) => ({ ...s }));
    migrated = true;
  }
  if (!Array.isArray(dbCache.settings.shapes) || dbCache.settings.shapes.length === 0) {
    dbCache.settings.shapes = DEFAULT_SHAPES.slice();
    migrated = true;
  }
  if (!dbCache.settings.nextPacketSeq || Number(dbCache.settings.nextPacketSeq) < 100000) {
    dbCache.settings.nextPacketSeq = 100001;
    migrated = true;
  }
  if (!Array.isArray(dbCache.veparis) || dbCache.veparis.length === 0) {
    dbCache.veparis = [
      {
        id: 'vep-default',
        name: `${dbCache.settings.companyName || 'MD Diamond'} (Default)`,
        phone: '',
        city: dbCache.settings.defaultCity || 'Surat',
        notes: 'Default company majuri rate slabs',
        isDefault: true,
        majuriSlabs: dbCache.settings.majuriSlabs.map((s) => ({ ...s })),
        createdAt: new Date().toISOString(),
      },
    ];
    migrated = true;
  }
  const defaultVepariId = dbCache.veparis[0].id;
  if (Array.isArray(dbCache.diamonds)) {
    for (const d of dbCache.diamonds) {
      if (d.expectedWeight === undefined || d.expectedWeight === null) {
        d.expectedWeight = d.currentWeight ?? d.roughWeight ?? 0;
        migrated = true;
      }
      if (!d.vepariId) {
        d.vepariId = defaultVepariId;
        migrated = true;
      }
    }
  }
  if (migrated) {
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
