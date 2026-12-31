const OPERATOR_TOKEN_KEY = 'md_operator_token';
const ADMIN_TOKEN_KEY = 'md_admin_token';

export function getToken(portal = 'operator') {
  return localStorage.getItem(portal === 'admin' ? ADMIN_TOKEN_KEY : OPERATOR_TOKEN_KEY);
}

export function setToken(token, portal = 'operator') {
  const key = portal === 'admin' ? ADMIN_TOKEN_KEY : OPERATOR_TOKEN_KEY;
  if (token) {
    localStorage.setItem(key, token);
  } else {
    localStorage.removeItem(key);
  }
}

export async function apiRequest(path, { method = 'GET', body, portal = 'operator' } = {}) {
  const token = getToken(portal);
  const headers = { 'Content-Type': 'application/json' };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(path, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export function formatDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatCarat(val) {
  const n = Number(val);
  if (Number.isNaN(n)) return '0.000';
  return n.toFixed(3);
}

export function downloadCsv(filename, headers, rows) {
  const escape = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const content = [
    headers.map(escape).join(','),
    ...rows.map((row) => row.map(escape).join(',')),
  ].join('\n');
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const DEFAULT_MAJURI_SLABS = [
  { id: 'slab-1', minCarat: 0.99, maxCarat: 1.99, ratePerCarat: 1100, label: '0.99 to 1.99 ct' },
  { id: 'slab-2', minCarat: 2.0, maxCarat: 3.99, ratePerCarat: 900, label: '2.00 to 3.99 ct' },
  { id: 'slab-3', minCarat: 4.0, maxCarat: 5.99, ratePerCarat: 700, label: '4.00 to 5.99 ct' },
  { id: 'slab-4', minCarat: 6.0, maxCarat: 8.99, ratePerCarat: 600, label: '6.00 to 8.99 ct' },
  { id: 'slab-5', minCarat: 9.0, maxCarat: null, ratePerCarat: 500, label: '9.00 ct & Up' },
];

export function calculateMajuri(roughWeight, slabs = DEFAULT_MAJURI_SLABS) {
  const list = Array.isArray(slabs) && slabs.length > 0 ? slabs : DEFAULT_MAJURI_SLABS;
  const wt = Number(roughWeight || 0);
  if (!wt || wt <= 0) {
    return { slabLabel: '—', ratePerCarat: 0, totalMajuri: 0, belowMin: false };
  }
  const sorted = list.slice().sort((a, b) => Number(a.minCarat) - Number(b.minCarat));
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
    totalMajuri: Math.round(wt * rate * 100) / 100,
    belowMin,
  };
}

export function formatINR(amount, maxDecimals = 2) {
  const n = Number(amount || 0);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: maxDecimals === 0 ? 0 : 0,
    maximumFractionDigits: maxDecimals,
  }).format(Number.isNaN(n) ? 0 : n);
}

export const DIAMOND_SHAPES = [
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
export const DIAMOND_COLORS = ['D', 'E', 'F', 'G', 'H', 'I', 'J', 'K'];
export const DIAMOND_CLARITIES = ['FL', 'IF', 'VVS1', 'VVS2', 'VS1', 'VS2', 'SI1', 'SI2', 'I1'];
export const DIAMOND_GRADES = ['EX', 'VG', 'GD', 'FR'];
export const PROCESS_STAGES = ['Ready for Issue', 'Sarin', 'Blocking', 'Ghat', 'Table', 'Polish', 'HPHT', 'HPHT Done', 'Checking', 'Rework', 'Completed'];
