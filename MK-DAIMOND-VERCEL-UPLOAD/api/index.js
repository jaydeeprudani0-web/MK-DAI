import app from '../server/index.js';

export default function handler(req, res) {
  try {
    const parsed = new URL(req.url || '/', 'http://localhost');
    const forwarded = parsed.searchParams.get('__vercel_path');
    if (forwarded !== null) {
      parsed.searchParams.delete('__vercel_path');
      const qs = parsed.searchParams.toString();
      req.url = `/api/${forwarded}${qs ? `?${qs}` : ''}`;
    } else if (!parsed.pathname.startsWith('/api')) {
      req.url = `/api${parsed.pathname === '/' ? '' : parsed.pathname}${parsed.search}`;
    }
  } catch {
    // keep original req.url if URL parsing fails
  }
  return app(req, res);
}
