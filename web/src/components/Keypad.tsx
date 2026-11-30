import { useState } from 'react';
import { api } from '../api';
import { categoryLabel, rupees, t } from '../i18n/ui-strings';
import { useStore } from '../store';
import { speakWithBrowser } from '../voice/player';
import { CheckIcon } from './ui';

const CATEGORIES = ['ride', 'cng', 'toll', 'food', 'stock', 'sale'] as const;
type Cat = (typeof CATEGORIES)[number];

export function Keypad() {
  const open = useStore((s) => s.keypadOpen);
  const lang = useStore((s) => s.profile?.lang ?? 'hi');
  const role = useStore((s) => s.profile?.role);
  const set = useStore((s) => s.set);
  const refreshEntries = useStore((s) => s.refreshEntries);
  const [digits, setDigits] = useState('');
  const [cat, setCat] = useState<Cat>(role === 'vendor' ? 'sale' : 'ride');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const n = Number(digits || '0');
  const isSale = cat === 'sale';

  const press = (d: string) => {
    setError('');
    if (d === '⌫') setDigits((x) => x.slice(0, -1));
    else if (digits.length < 7) setDigits((x) => (x === '0' ? d : x + d));
  };

  const close = () => {
    setDigits('');
    setError('');
    set({ keypadOpen: false, ui: { pending: 'none' } });
  };

  const submit = async () => {
    if (!n) return;
    setBusy(true);
    try {
      const entry = await api.addEntry(isSale ? { category: 'sale', qty: n } : { category: cat, amount: n });
      await refreshEntries();
      const text = `${categoryLabel(lang, cat)} ${isSale ? `${n} ${t(lang, 'plates')}` : rupees(n)} ✓`;
      set({ caption: text, undoable: { id: entry.id, until: Date.now() + 10_000 } });
      void speakWithBrowser(t(lang, 'saved'), lang);
      close();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-end bg-kk-strong/40" role="dialog" aria-modal="true" aria-label={t(lang, 'manualEntry')}>
      <div className="mx-auto w-full max-w-[440px] animate-slideup rounded-t-[24px] bg-kk-bg px-6 pb-6 pt-3 shadow-2xl">
        <div className="mx-auto mb-2 h-1 w-10 rounded-full bg-kk-line2" aria-hidden="true" />
        <div className="mb-2 flex items-center justify-between">
          <h2 className="font-serif text-2xl text-kk-ink">{t(lang, 'manualEntry')}</h2>
          <button type="button" onClick={close} className="-mr-2 flex h-11 w-11 items-center justify-center rounded-full text-xl text-kk-meta" aria-label={t(lang, 'close')}>
            ✕
          </button>
        </div>

        <div className="kk-card mb-3 flex flex-col items-center px-4 py-3" aria-live="polite">
          <span className="kk-eyebrow">{isSale ? t(lang, 'plates') : t(lang, 'amount')}</span>
          <div className="font-serif text-[48px] leading-[56px] tracking-[-1px] text-kk-ink">{isSale ? n : rupees(n)}</div>
        </div>

        <p className="mb-2 text-sm text-kk-meta">{t(lang, 'pickCategory')}</p>
        <div className="mb-3 flex flex-wrap gap-2">
          {CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCat(c)}
              aria-pressed={cat === c}
              className={`h-11 min-w-[58px] rounded-full border px-3.5 text-[15px] font-semibold ${
                cat === c ? 'border-kk-strong bg-kk-strong text-kk-on' : 'border-kk-line2 bg-white text-kk-ink'
              }`}
            >
              {categoryLabel(lang, c)}
            </button>
          ))}
        </div>
        {isSale && <p className="mb-2 text-[13px] text-kk-meta">{t(lang, 'platesHint')}</p>}

        <div className="grid grid-cols-3 gap-2">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0'].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => press(d)}
              className="h-[64px] rounded-[14px] border border-kk-line bg-white font-serif text-[34px] text-kk-ink active:bg-kk-surface2"
              aria-label={d === '⌫' ? 'Backspace' : d}
            >
              {d}
            </button>
          ))}
          <button
            type="button"
            onClick={submit}
            disabled={!n || busy}
            className="flex h-[64px] items-center justify-center rounded-[14px] bg-kk-green text-kk-on disabled:opacity-40"
            aria-label={t(lang, 'save')}
          >
            <CheckIcon size={30} color="#fdfdfd" width={2.6} />
          </button>
        </div>
        {error && <p className="mt-2 text-center text-sm text-kk-red">{error}</p>}
      </div>
    </div>
  );
}
