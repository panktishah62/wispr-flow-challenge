import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import type { NextFunction, Request, Response } from 'express';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { config, providers, resetSarvamBudget, sarvamKey, spendSarvam } from '../config';
import { getDb, openDb, setDb } from '../db';
import { createApp } from '../index';
import { rateLimiter } from '../routes/limits';
import { synthesize } from '../tts/sarvam';

function call(mw: ReturnType<typeof rateLimiter>, deviceId: string, ip = '1.2.3.4'): number {
  let status = 200;
  const res = {
    setHeader: () => res,
    status: (s: number) => {
      status = s;
      return res;
    },
    json: () => res,
  } as unknown as Response;
  mw({ deviceId, ip } as Request, res, (() => {}) as NextFunction);
  return status;
}

describe('rate limiter', () => {
  it('allows max requests per device per window, then 429 until the window resets', () => {
    let t = 0;
    const mw = rateLimiter({ max: 3, windowMs: 60_000, now: () => t });
    expect([1, 2, 3].map(() => call(mw, 'device-aaaa'))).toEqual([200, 200, 200]);
    expect(call(mw, 'device-aaaa')).toBe(429);
    expect(call(mw, 'device-bbbb')).toBe(200);
    t = 60_000;
    expect(call(mw, 'device-aaaa')).toBe(200);
  });

  it('caps one IP at five times the device limit, so rotating device ids does not help', () => {
    const mw = rateLimiter({ max: 2, now: () => 0 });
    const statuses = Array.from({ length: 11 }, (_, i) => call(mw, `device-${1000 + i}`, '9.9.9.9'));
    expect(statuses.slice(0, 10).every((s) => s === 200)).toBe(true);
    expect(statuses[10]).toBe(429);
  });

  it('max 0 turns the limit off', () => {
    const mw = rateLimiter({ max: 0 });
    expect(Array.from({ length: 50 }, () => call(mw, 'device-cccc')).every((s) => s === 200)).toBe(true);
  });
});

describe('rate limit on the real routes', () => {
  let dir = '';
  let server: Server;
  let base = '';
  const saved = { rate: config.rateLimitPerMin, key: config.sarvamKey };

  beforeAll(async () => {
    config.rateLimitPerMin = 2;
    config.sarvamKey = '';
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kk-limits-'));
    setDb(openDb(path.join(dir, 'kamai.db')));
    server = createApp().listen(0);
    await new Promise((r) => server.once('listening', r));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
  });

  afterAll(() => {
    config.rateLimitPerMin = saved.rate;
    config.sarvamKey = saved.key;
    server.close();
    getDb().close();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it('returns 429 rate_limited on /tts after the limit, but leaves other routes alone', async () => {
    const tts = () =>
      fetch(`${base}/tts`, {
        method: 'POST',
        headers: { 'X-Device-Id': 'limit-device-01', 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: 'नमस्ते', lang: 'hi' }),
      });
    expect((await tts()).status).toBe(503); // no key: still not a 500
    expect((await tts()).status).toBe(503);
    const third = await tts();
    expect(third.status).toBe(429);
    expect(await third.json()).toEqual({ error: 'rate_limited' });
    const entries = await fetch(`${base}/entries`, { headers: { 'X-Device-Id': 'limit-device-01' } });
    expect(entries.status).toBe(200);
  });
});

describe('daily Sarvam cap', () => {
  const saved = { key: config.sarvamKey, limit: config.sarvamDailyLimit };

  afterEach(() => {
    config.sarvamKey = saved.key;
    config.sarvamDailyLimit = saved.limit;
    resetSarvamBudget();
    vi.unstubAllGlobals();
  });

  it('acts as if the key is unset once the limit is used, so nothing calls Sarvam', async () => {
    config.sarvamKey = 'test-key';
    config.sarvamDailyLimit = 2;
    resetSarvamBudget();
    expect(providers().tts).toBe(true);
    spendSarvam();
    spendSarvam();
    expect(sarvamKey()).toBe('');
    expect(providers()).toMatchObject({ tts: false, llm: false, stt: { sarvam: false } });

    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    expect(await synthesize('कुछ नया वाक्य', 'hi')).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('limit 0 means no cap', () => {
    config.sarvamKey = 'test-key';
    config.sarvamDailyLimit = 0;
    resetSarvamBudget();
    for (let i = 0; i < 100; i++) spendSarvam();
    expect(sarvamKey()).toBe('test-key');
  });
});
