import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { config } from '../config';
import { getDb, listEntriesBetween, openDb, setDb, upsertProfile } from '../db';
import { practiceEngine } from '../dialog/deps';
import { LANGS, type Lang, type Role } from '../types';

type PhraseFn = (lang: Lang, role: Role) => string;

let dir = '';
let practicePhrase: PhraseFn;
const sarvamKey = config.sarvamKey;

beforeAll(async () => {
  // Rules only: the practice phrases must parse without the LLM fallback.
  (config as { sarvamKey: string }).sarvamKey = '';
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kk-practice-'));
  setDb(openDb(path.join(dir, 'kamai.db')));
  const webStrings = '../../../web/src/i18n/onboarding-strings';
  ({ practicePhrase } = (await import(/* @vite-ignore */ webStrings)) as { practicePhrase: PhraseFn });
});

afterAll(() => {
  (config as { sarvamKey: string }).sarvamKey = sarvamKey;
  getDb().close();
  fs.rmSync(dir, { recursive: true, force: true });
});

describe('onboarding practice turn', () => {
  for (const lang of LANGS) {
    for (const role of ['driver', 'vendor'] as Role[]) {
      it(`${lang} ${role}: example phrase is understood and nothing is saved`, async () => {
        const deviceId = `practice-${lang}-${role}`;
        upsertProfile(deviceId, { name: 'Test', lang, role, plate_price: role === 'vendor' ? 30 : null });
        const phrase = practicePhrase(lang, role);
        const res = await practiceEngine.handle({ deviceId, lang, transcript: phrase });
        expect(res.intent, phrase).toBe(role === 'vendor' ? 'sale' : 'income');
        expect(res.entry?.amount, phrase).toBe(role === 'vendor' ? 1500 : 300);
        expect(res.entry?.id.startsWith('practice-')).toBe(true);
        if (role === 'vendor') expect(res.replyText).toContain('50');
        expect(listEntriesBetween(deviceId, '2000-01-01', '2100-01-01')).toHaveLength(0);
      });
    }
  }
});
