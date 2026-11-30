import type {
  Entry,
  Lang,
  OnboardingResponse,
  Period,
  Profile,
  ProviderConfig,
  Role,
  Summary,
  Totals,
  VoiceResponse,
} from './types';
import { t } from './i18n/ui-strings';

export class NetworkError extends Error {
  constructor(message = 'network') {
    super(message);
  }
}

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message?: string,
  ) {
    super(message ?? code);
  }
}

const DEVICE_KEY = 'kk.deviceId';

function uuid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

export function deviceId(): string {
  let id = localStorage.getItem(DEVICE_KEY);
  if (!id) {
    id = uuid();
    localStorage.setItem(DEVICE_KEY, id);
  }
  return id;
}

interface RequestOpts {
  method?: string;
  json?: unknown;
  form?: FormData;
  timeoutMs?: number;
  raw?: boolean;
}

async function request<T>(path: string, opts: RequestOpts = {}): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? 15000);
  const headers: Record<string, string> = { 'X-Device-Id': deviceId() };
  let body: BodyInit | undefined;
  if (opts.form) body = opts.form;
  else if (opts.json !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(opts.json);
  }
  let res: Response;
  try {
    res = await fetch(`/api${path}`, { method: opts.method ?? 'GET', headers, body, signal: controller.signal });
  } catch (err) {
    const lang = (document.documentElement.lang || 'hi') as Lang;
    if ((err as Error).name === 'AbortError') throw new ApiError(0, 'timeout', t(lang, 'serverTimeout'));
    throw new NetworkError(t(lang, 'serverUnreachable'));
  } finally {
    clearTimeout(timer);
  }
  if (!res.ok) {
    let code = `http_${res.status}`;
    let message: string | undefined;
    try {
      const j = (await res.json()) as { error?: string; message?: string };
      code = j.error ?? code;
      message = j.message;
    } catch {
      /* not json */
    }
    if (res.status === 429) message = t((document.documentElement.lang || 'hi') as Lang, 'serverError');
    throw new ApiError(res.status, code, message);
  }
  if (opts.raw) return (await res.blob()) as T;
  return (await res.json()) as T;
}

export interface VoicePayload {
  wav: Blob;
  lang: Lang;
  rmsDb: number;
  durationMs: number;
  clientTs: string;
}

export const api = {
  config: () => request<ProviderConfig>('/config', { timeoutMs: 5000 }),
  getProfile: async (): Promise<Profile | null> => {
    try {
      return await request<Profile>('/profile');
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) return null;
      throw err;
    }
  },
  putProfile: (patch: Partial<Pick<Profile, 'name' | 'lang' | 'role' | 'plate_price'>>) =>
    request<Profile>('/profile', { method: 'PUT', json: patch }),
  deleteProfile: () => request<{ ok: true }>('/profile', { method: 'DELETE' }),
  onboarding: (body: { step: 'start' | 'name' | 'role' | 'plate_price'; lang: Lang; text?: string; role?: Role }) =>
    request<OnboardingResponse>('/onboarding', { method: 'POST', json: body, timeoutMs: 20000 }),
  voice: (p: VoicePayload) => {
    const form = new FormData();
    form.append('audio', p.wav, 'speech.wav');
    form.append('lang', p.lang);
    form.append('rmsDb', String(p.rmsDb));
    form.append('durationMs', String(p.durationMs));
    form.append('clientTs', p.clientTs);
    return request<VoiceResponse>('/voice', { method: 'POST', form, timeoutMs: 25000 });
  },
  stt: (wav: Blob, lang: Lang) => {
    const form = new FormData();
    form.append('audio', wav, 'speech.wav');
    form.append('lang', lang);
    return request<{ text: string; provider: string | null }>('/stt', { method: 'POST', form, timeoutMs: 15000 });
  },
  text: (body: {
    text: string;
    lang: Lang;
    alternatives?: string[];
    confidence?: number;
    source?: 'browser' | 'tap' | 'debug';
    clientTs?: string;
    /** Onboarding practice: parsed and answered, but not saved. */
    practice?: boolean;
  }) => request<VoiceResponse>('/text', { method: 'POST', json: { clientTs: new Date().toISOString(), ...body }, timeoutMs: 20000 }),
  entries: (date?: string) => request<Entry[]>(`/entries${date ? `?date=${date}` : ''}`),
  addEntry: (e: { category: string; amount?: number; qty?: number; payment?: 'cash' | 'upi' }) =>
    request<Entry & { today: Totals }>('/entries', { method: 'POST', json: e }),
  deleteEntry: (id: string) => request<{ ok: true }>(`/entries/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  summary: (period: Period) => request<Summary>(`/summary?period=${period}`),
  demoSeed: (role: Role) => request<{ inserted: number }>('/demo/seed', { method: 'POST', json: { role }, timeoutMs: 30000 }),
  demoReset: () => request<{ ok: true }>('/demo/reset', { method: 'POST' }),
  tts: (text: string, lang: Lang) => request<Blob>('/tts', { method: 'POST', json: { text, lang }, raw: true, timeoutMs: 15000 }),
  report: (url: string) => request<Blob>(url.replace(/^\/api/, ''), { raw: true, timeoutMs: 30000 }),
};
