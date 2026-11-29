import { getConfig } from '../config.js';

export function directoryRoutes(localRoutes) {
  return async (req, res, next) => {
    const { url } = getConfig().directory;
    if (!url) return localRoutes(req, res, next);

    try {
      // Set pathname explicitly so that an incoming request cannot change the upstream host.
      const incoming = new URL('http://tracker' + req.originalUrl);
      const target = new URL(url);
      target.pathname = incoming.pathname;
      target.search = incoming.search;
      const upstream = await fetch(target, {
        method: req.method,
        headers: { Authorization: req.get('authorization') || '', 'Content-Type': 'application/json' },
        body: ['GET', 'HEAD'].includes(req.method) || req.body === undefined ? undefined : JSON.stringify(req.body),
        redirect: 'error',
        signal: AbortSignal.timeout(120_000),
      });
      return res.status(upstream.status).type('json').send(await upstream.text());
    } catch {
      return res.status(503).json({ error: 'Справочник проектов и клиентов недоступен' });
    }
  };
}
