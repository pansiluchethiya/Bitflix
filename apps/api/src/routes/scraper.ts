import type { Hono } from 'hono';

export function registerScraperRoutes(app: Hono) {
  const base = (process.env.SCRAPER_URL ?? 'http://localhost:5180').replace(/\/+$/, '');
  app.get('/api/v1/scraper/streams/:type/:id', async (c) => {
    const { type, id } = c.req.param();
    const q = c.req.query();
    const params = new URLSearchParams(q as any).toString();
    const url = `${base}/api/streams/${type}/${id}${params ? '?' + params : ''}`;
    try {
      const r = await fetch(url);
      const data = await r.json();
      return c.json(data, r.status as any);
    } catch {
      return c.json({ error: { code: 'UPSTREAM_UNAVAILABLE', message: 'Scraper unreachable', retryable: true } }, 502);
    }
  });
}
