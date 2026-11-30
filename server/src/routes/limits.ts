import type { NextFunction, Request, Response } from 'express';

/** Paths that can reach a paid provider (STT, LLM, TTS). */
export const PROVIDER_PATHS = ['/voice', '/stt', '/text', '/tts', '/onboarding'];

/**
 * Fixed-window limiter keyed by device id and by IP, kept in memory (one instance, no shared store).
 * A request over either limit gets 429 rate_limited.
 */
export function rateLimiter(opts: { max: number; windowMs?: number; now?: () => number }) {
  const windowMs = opts.windowMs ?? 60_000;
  const now = opts.now ?? Date.now;
  const hits = new Map<string, { start: number; count: number }>();

  const bump = (key: string, t: number): number => {
    const h = hits.get(key);
    if (!h || t - h.start >= windowMs) {
      hits.set(key, { start: t, count: 1 });
      return 1;
    }
    h.count += 1;
    return h.count;
  };

  return (req: Request, res: Response, next: NextFunction): void => {
    if (opts.max <= 0) return next();
    const t = now();
    if (hits.size > 10_000) for (const [k, h] of hits) if (t - h.start >= windowMs) hits.delete(k);
    const byDevice = bump(`d:${req.deviceId ?? ''}`, t);
    const byIp = bump(`i:${req.ip ?? ''}`, t);
    // Several phones can share one IP (mobile carrier NAT), so the IP allowance is wider.
    if (byDevice > opts.max || byIp > opts.max * 5) {
      res.setHeader('Retry-After', String(Math.ceil(windowMs / 1000)));
      res.status(429).json({ error: 'rate_limited' });
      return;
    }
    next();
  };
}
