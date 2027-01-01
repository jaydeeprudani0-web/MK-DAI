import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import bcrypt from 'bcryptjs';
import { MongoClient } from 'mongodb';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : process.env.VERCEL
  ? path.join('/tmp', 'md-diamond-data')
  : path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'md-diamond.json');

const MONGODB_URI = (process.env.MONGODB_URI || '').trim();
const MONGODB_DB = (process.env.MONGODB_DB || 'mk_diamond').trim();
const USE_MONGO = Boolean(MONGODB_URI);

const COLLECTIONS = ['veparis', 'users', 'karigars', 'diamonds', 'transactions'];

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
      companyName: 'MK Diamond',
      companyPhone: '9033718186',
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
        name: 'MK Diamond (Default)',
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

function migrateDbInPlace(data) {
  let migrated = false;
  if (!data.settings) {
    data.settings = {};
    migrated = true;
  }
  if (!data.settings.companyPhone) {
    data.settings.companyPhone = '9033718186';
    migrated = true;
  }
  if (!Array.isArray(data.settings.majuriSlabs) || data.settings.majuriSlabs.length === 0) {
    data.settings.majuriSlabs = DEFAULT_MAJURI_SLABS.map((s) => ({ ...s }));
    migrated = true;
  }
  if (!Array.isArray(data.settings.shapes) || data.settings.shapes.length === 0) {
    data.settings.shapes = DEFAULT_SHAPES.slice();
    migrated = true;
  }
  if (!data.settings.nextPacketSeq || Number(data.settings.nextPacketSeq) < 100000) {
    data.settings.nextPacketSeq = 100001;
    migrated = true;
  }
  if (!Array.isArray(data.veparis) || data.veparis.length === 0) {
    data.veparis = [
      {
        id: 'vep-default',
        name: `${data.settings.companyName || 'MK Diamond'} (Default)`,
        phone: '',
        city: data.settings.defaultCity || 'Surat',
        notes: 'Default company majuri rate slabs',
        isDefault: true,
        majuriSlabs: data.settings.majuriSlabs.map((s) => ({ ...s })),
        createdAt: new Date().toISOString(),
      },
    ];
    migrated = true;
  }
  if (!Array.isArray(data.users) || data.users.length === 0) {
    const seed = createSeedData();
    data.users = seed.users;
    migrated = true;
  }
  if (!Array.isArray(data.karigars)) {
    data.karigars = [];
    migrated = true;
  }
  if (!Array.isArray(data.diamonds)) {
    data.diamonds = [];
    migrated = true;
  }
  if (!Array.isArray(data.transactions)) {
    data.transactions = [];
    migrated = true;
  }

  const defaultVepariId = data.veparis[0].id;
  for (const d of data.diamonds) {
    if (d.expectedWeight === undefined || d.expectedWeight === null) {
      d.expectedWeight = d.currentWeight ?? d.roughWeight ?? 0;
      migrated = true;
    }
    if (!d.vepariId) {
      d.vepariId = defaultVepariId;
      migrated = true;
    }
  }
  return migrated;
}

// ─── MongoDB Atlas Connection Cache (Serverless-Safe) ───────────────────
async function getMongoDb() {
  if (!globalThis.__mkDiamondMongoPromise) {
    const client = new MongoClient(MONGODB_URI, {
      maxPoolSize: 5,
      serverSelectionTimeoutMS: 8000,
    });
    globalThis.__mkDiamondMongoPromise = client.connect().catch((err) => {
      globalThis.__mkDiamondMongoPromise = null;
      throw err;
    });
  }
  const client = await globalThis.__mkDiamondMongoPromise;
  return client.db(MONGODB_DB);
}

function stripMongoId(doc) {
  if (!doc) return doc;
  const { _id, ...rest } = doc;
  return rest;
}

async function syncCollection(col, docs) {
  const safeDocs = Array.isArray(docs) ? docs : [];
  const ids = safeDocs.map((d) => String(d.id));

  if (safeDocs.length > 0) {
    const ops = safeDocs.map((d) => ({
      replaceOne: {
        filter: { _id: String(d.id) },
        replacement: { ...d, _id: String(d.id) },
        upsert: true,
      },
    }));
    await col.bulkWrite(ops, { ordered: false });
  }

  if (ids.length > 0) {
    await col.deleteMany({ _id: { $nin: ids } });
  } else {
    await col.deleteMany({});
  }
}

let dbCache = null;

export async function loadDb() {
  if (USE_MONGO) {
    const mdb = await getMongoDb();
    const settingsDoc = await mdb.collection('settings').findOne({ _id: 'main' });

    if (!settingsDoc) {
      const seed = createSeedData();
      await saveDb(seed);
      dbCache = seed;
      return dbCache;
    }

    const loaded = {
      settings: stripMongoId(settingsDoc),
    };

    await Promise.all(
      COLLECTIONS.map(async (name) => {
        const docs = await mdb.collection(name).find({}).toArray();
        loaded[name] = docs.map(stripMongoId);
      })
    );

    const migrated = migrateDbInPlace(loaded);
    if (migrated) {
      await saveDb(loaded);
    }
    dbCache = loaded;
    return dbCache;
  }

  // Local JSON file fallback (when MONGODB_URI is not configured)
  ensureDataDir();
  if (!fs.existsSync(DB_FILE)) {
    const seed = createSeedData();
    await saveDb(seed);
    dbCache = seed;
    return dbCache;
  }
  const raw = fs.readFileSync(DB_FILE, 'utf-8');
  dbCache = JSON.parse(raw);
  if (migrateDbInPlace(dbCache)) {
    await saveDb(dbCache);
  }
  return dbCache;
}

export function getDb() {
  if (!dbCache) {
    if (USE_MONGO) {
      throw new Error('Database not loaded yet. Please retry.');
    }
    ensureDataDir();
    if (!fs.existsSync(DB_FILE)) {
      dbCache = createSeedData();
      const tmpFile = `${DB_FILE}.tmp`;
      fs.writeFileSync(tmpFile, JSON.stringify(dbCache, null, 2), 'utf-8');
      fs.renameSync(tmpFile, DB_FILE);
    } else {
      dbCache = JSON.parse(fs.readFileSync(DB_FILE, 'utf-8'));
      migrateDbInPlace(dbCache);
    }
  }
  return dbCache;
}

export async function saveDb(data = dbCache) {
  dbCache = data;
  if (USE_MONGO) {
    const mdb = await getMongoDb();
    await mdb.collection('settings').replaceOne(
      { _id: 'main' },
      { ...data.settings, _id: 'main' },
      { upsert: true }
    );
    await Promise.all(
      COLLECTIONS.map((name) => syncCollection(mdb.collection(name), data[name]))
    );
    return;
  }

  ensureDataDir();
  const tmpFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpFile, DB_FILE);
}

export async function resetDb() {
  const seed = createSeedData();
  await saveDb(seed);
  return seed;
}

export function getDbPath() {
  return USE_MONGO ? `mongodb://${MONGODB_DB}` : DB_FILE;
}

export function getStorageInfo() {
  return {
    storage: USE_MONGO ? 'mongodb' : 'file',
    mongoConfigured: USE_MONGO,
    dbName: USE_MONGO ? MONGODB_DB : path.basename(DB_FILE),
  };
}
