import { useState } from 'react';
import { api } from '../api';
import { DEBUG } from '../debug';
import { AutoIcon, KeypadIcon, StallIcon } from '../components/ui';
import { LANG_NAMES, t } from '../i18n/ui-strings';
import { useStore } from '../store';
import type { Lang, Role } from '../types';
import { hasBrowserStt } from '../voice/browserStt';

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="kk-eyebrow">{label}</span>
      {children}
    </label>
  );
}

const inputCls = 'h-[54px] rounded-[14px] border border-kk-line2 bg-white px-4 text-base text-kk-strong outline-none focus:border-kk-strong';

export function Settings() {
  const profile = useStore((s) => s.profile)!;
  const config = useStore((s) => s.config);
  const set = useStore((s) => s.set);
  const refreshEntries = useStore((s) => s.refreshEntries);
  const lang = profile.lang;

  const [name, setName] = useState(profile.name ?? '');
  const [role, setRole] = useState<Role>(profile.role ?? 'driver');
  const [price, setPrice] = useState(profile.plate_price ? String(profile.plate_price) : '');
  const [formLang, setFormLang] = useState<Lang>(lang);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmReset, setConfirmReset] = useState<'entries' | 'all' | null>(null);

  const save = async () => {
    setBusy(true);
    try {
      const p = await api.putProfile({
        name: name.trim() || null,
        lang: formLang,
        role,
        plate_price: price ? Math.round(Number(price)) || null : null,
      });
      set({ profile: p });
      setMsg(t(p.lang, 'saved'));
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const seed = async () => {
    setBusy(true);
    try {
      const r = await api.demoSeed(role);
      const p = await api.getProfile();
      if (p) set({ profile: p });
      await refreshEntries();
      setMsg(t(lang, 'demoLoaded', { n: r.inserted }));
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const reset = async (what: 'entries' | 'all') => {
    setBusy(true);
    try {
      if (what === 'entries') {
        await api.demoReset();
        await refreshEntries();
        setMsg('✓');
      } else {
        await api.deleteProfile();
        set({ profile: null, entries: [], today: { income: 0, expense: 0, profit: 0 }, caption: '', heard: '', screen: 'home' });
      }
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
      setConfirmReset(null);
    }
  };

  const status = (ok: boolean) => (ok ? '✅ key set' : '— key not set');

  return (
    <div className="flex flex-col gap-4 px-6 pb-28">
      <section className="kk-card flex flex-col gap-4 px-[18px] py-5">
        <Row label={t(lang, 'name')}>
          <input className={`${inputCls} font-serif text-2xl`} value={name} onChange={(e) => setName(e.target.value)} maxLength={60} />
        </Row>
        <Row label={t(lang, 'language')}>
          <select className={inputCls} value={formLang} onChange={(e) => setFormLang(e.target.value as Lang)}>
            {(Object.keys(LANG_NAMES) as Lang[]).map((l) => (
              <option key={l} value={l}>
                {LANG_NAMES[l]}
              </option>
            ))}
          </select>
        </Row>
        <div className="flex flex-col gap-1.5">
          <span className="kk-eyebrow">{t(lang, 'role')}</span>
          <div className="grid grid-cols-2 gap-2.5">
            {(['driver', 'vendor'] as Role[]).map((r) => (
              <button
                key={r}
                type="button"
                aria-pressed={role === r}
                onClick={() => setRole(r)}
                className={`flex flex-col items-center gap-1.5 rounded-2xl border px-2 pb-3 pt-2 text-[15px] font-semibold ${
                  role === r ? 'border-kk-strong bg-kk-surface2 ring-1 ring-kk-strong' : 'border-kk-line2 bg-white'
                }`}
              >
                <span className="flex h-14 w-14 items-center justify-center [&>svg]:h-12 [&>svg]:w-12">{r === 'driver' ? <AutoIcon /> : <StallIcon />}</span>
                {t(lang, r)}
              </button>
            ))}
          </div>
        </div>
        {role === 'vendor' && (
          <Row label={t(lang, 'platePrice')}>
            <input className={inputCls} inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value.replace(/\D/g, ''))} />
          </Row>
        )}
        <button type="button" disabled={busy} onClick={() => void save()} className="kk-btn">
          {t(lang, 'save')}
        </button>
        {msg && (
          <p className="text-center text-sm font-medium text-kk-greenDk" role="status">
            {msg}
          </p>
        )}
      </section>

      <section className="flex flex-col gap-2.5">
        <button type="button" onClick={() => set({ keypadOpen: true })} className="kk-btn-outline">
          <KeypadIcon size={18} />
          {t(lang, 'manualEntry')}
        </button>
        <button type="button" disabled={busy} onClick={() => void seed()} className="kk-btn-outline">
          {t(lang, 'loadDemo')}
        </button>
        <p className="px-1 text-[13px] leading-[18px] text-kk-meta">{t(lang, 'demoHelp')}</p>
        {confirmReset ? (
          <div className="flex flex-col gap-3 rounded-2xl border border-kk-line bg-white px-[18px] py-4" role="alert">
            <p className="text-base font-semibold text-kk-red">{t(lang, 'confirmReset')}</p>
            <div className="flex gap-2">
              <button type="button" onClick={() => setConfirmReset(null)} className="kk-btn-outline h-11 flex-1">
                {t(lang, 'no')}
              </button>
              <button type="button" onClick={() => void reset(confirmReset)} className="kk-btn h-11 flex-1 bg-kk-red">
                {t(lang, 'yes')}
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setConfirmReset('entries')} className="kk-btn-outline h-12 text-sm text-kk-red">
              {t(lang, 'resetEntries')}
            </button>
            <button type="button" onClick={() => setConfirmReset('all')} className="kk-btn-outline h-12 text-sm text-kk-red">
              {t(lang, 'resetAll')}
            </button>
          </div>
        )}
      </section>

      {DEBUG && config && (
        <section className="kk-card px-[18px] py-4 text-sm">
          <h2 className="kk-eyebrow mb-2">{t(lang, 'providers')}</h2>
          <ul className="space-y-1 text-kk-meta">
            <li>Wispr Flow STT: {status(config.stt.wispr)}</li>
            <li>Sarvam STT (saaras:v4): {status(config.stt.sarvam)}</li>
            <li>Dual-check: {config.dualCheck ? 'on' : 'off'}</li>
            <li>LLM fallback (sarvam-105b): {config.llm ? 'on' : 'off (rules only)'}</li>
            <li>TTS (bulbul:v3): {config.tts ? 'Sarvam' : 'browser speechSynthesis'}</li>
            <li>Browser speech recognition: {hasBrowserStt() ? 'available' : 'not available'}</li>
          </ul>
        </section>
      )}
    </div>
  );
}
