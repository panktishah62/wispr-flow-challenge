import { Router } from 'express';
import { z } from 'zod';
import { deleteEntries, deleteProfile, getProfile, upsertProfile } from '../db';
import { engine } from '../dialog/deps';
import { hasGroup } from '../nlu/lexicon';
import { normalise } from '../nlu/normalise';
import { fold, tokenize } from '../nlu/text';
import { reply, type ReplyKey } from '../replies/templates';
import { synthesize } from '../tts/sarvam';
import { ah } from './util';
import { LANGS, type Lang, type Role } from '../types';

const Patch = z.object({
  name: z.string().trim().max(60).nullable().optional(),
  lang: z.enum(LANGS).optional(),
  role: z.enum(['driver', 'vendor']).nullable().optional(),
  plate_price: z.number().int().min(1).max(10_000).nullable().optional(),
});

export const profileRouter = Router();

profileRouter.get(
  '/profile',
  ah(async (req, res) => {
    const p = getProfile(req.deviceId);
    if (!p) return res.status(404).json({ error: 'not_found' });
    res.json(p);
  }),
);

profileRouter.put(
  '/profile',
  ah(async (req, res) => {
    const parsed = Patch.safeParse(req.body ?? {});
    if (!parsed.success) return res.status(400).json({ error: 'invalid_body', message: parsed.error.message });
    res.json(upsertProfile(req.deviceId, parsed.data));
  }),
);

/** Wipes the device: entries, profile and dialog state. */
profileRouter.delete(
  '/profile',
  ah(async (req, res) => {
    deleteEntries(req.deviceId);
    deleteProfile(req.deviceId);
    engine.clear(req.deviceId);
    res.json({ ok: true });
  }),
);

// ---------------- voice-led onboarding (section 10.1) ----------------

const NAME_FILLER = new Set(
  [
    'mera', 'meraa', 'naam', 'nam', 'hai', 'he', 'main', 'mai', 'hoon', 'hu', 'ji', 'मेरा', 'नाम', 'है', 'मैं', 'हूं', 'हूँ', 'जी',
    'majha', 'maza', 'majhe', 'naav', 'nav', 'aahe', 'माझं', 'माझे', 'माझा', 'नाव', 'आहे', 'मी',
    'என்', 'பெயர்', 'நான்', 'என்னோட', 'பேரு',
    'আমার', 'নাম', 'আমি', 'হল', 'হলো',
    'મારું', 'મારુ', 'નામ', 'છે', 'હું',
    'ನನ್ನ', 'ಹೆಸರು', 'ನಾನು',
    'എന്റെ', 'പേര്', 'ഞാൻ', 'ആണ്',
    'ମୋର', 'ମୋ', 'ନାମ', 'ମୁଁ', 'ଅଟେ',
    'ਮੇਰਾ', 'ਨਾਮ', 'ਨਾਂ', 'ਹੈ', 'ਮੈਂ', 'ਹਾਂ', 'ਜੀ',
    'నా', 'పేరు', 'నేను',
    'my', 'name', 'is', 'i', 'am', "i'm", 'im', 'its', "it's", 'this',
  ].map(fold),
);

export function extractName(text: string): string {
  const words = text
    .replace(/[.,!?।]/g, ' ')
    .split(/\s+/)
    .filter((w) => w && !NAME_FILLER.has(fold(w)));
  const name = words.slice(0, 3).join(' ').trim();
  return name.replace(/^[a-z]/, (c) => c.toUpperCase());
}

export function detectRole(text: string): Role | null {
  const tokens = tokenize(fold(text));
  if (hasGroup(tokens, 'vendor_role')) return 'vendor';
  if (hasGroup(tokens, 'driver_role')) return 'driver';
  return null;
}

const Step = z.object({
  step: z.enum(['start', 'name', 'role', 'plate_price']),
  text: z.string().max(200).optional(),
  role: z.enum(['driver', 'vendor']).optional(),
  lang: z.enum(LANGS),
});

type Next = 'name' | 'role' | 'plate_price' | 'done';

profileRouter.post(
  '/onboarding',
  ah(async (req, res) => {
    const parsed = Step.safeParse(req.body ?? {});
    if (!parsed.success) return res.status(400).json({ error: 'invalid_body', message: parsed.error.message });
    const { step, text = '', lang } = parsed.data;
    const id = req.deviceId;

    let next: Next;
    let key: ReplyKey;
    let ok = true;
    let vars: Record<string, string | number> | undefined;

    if (step === 'start') {
      upsertProfile(id, { lang });
      next = 'name';
      key = 'ask_name';
    } else if (step === 'name') {
      const name = extractName(text);
      if (!name) {
        ok = false;
        next = 'name';
        key = 'ask_name';
      } else {
        upsertProfile(id, { name, lang });
        next = 'role';
        key = 'ask_role';
      }
    } else if (step === 'role') {
      const role = parsed.data.role ?? detectRole(text);
      if (!role) {
        ok = false;
        next = 'role';
        key = 'ask_role';
      } else {
        const p = upsertProfile(id, { role, lang });
        if (role === 'vendor') {
          next = 'plate_price';
          key = 'ask_plate_price';
        } else {
          next = 'done';
          key = 'welcome';
          vars = { name: p.name ?? '' };
        }
      }
    } else {
      const n = normalise(text).numbers.find((x) => x.value > 0);
      if (!n) {
        ok = false;
        next = 'plate_price';
        key = 'ask_plate_price';
      } else {
        const p = upsertProfile(id, { plate_price: Math.round(n.value), lang });
        next = 'done';
        key = 'welcome';
        vars = { name: p.name ?? '' };
      }
    }

    const replyText = reply(lang as Lang, key, vars);
    res.json({ ok, next, profile: getProfile(id), replyText, replyAudio: await synthesize(replyText, lang as Lang) });
  }),
);
