import { api } from '../api';
import { DEBUG } from '../debug';
import { LANG_NAMES, t } from '../i18n/ui-strings';
import { useStore } from '../store';
import type { Lang } from '../types';
import { KeyBanner } from './KeyBanner';
import { ProviderChips } from './ProviderChips';
import { MicIcon } from './ui';

export function Header() {
  const profile = useStore((s) => s.profile);
  const set = useStore((s) => s.set);
  const lang = profile?.lang ?? 'hi';

  const changeLang = async (l: Lang) => {
    if (!profile) return;
    set({ profile: { ...profile, lang: l } });
    try {
      set({ profile: await api.putProfile({ lang: l }) });
    } catch {
      /* offline: keep local */
    }
  };

  return (
    <header className="sticky top-0 z-20 space-y-2 bg-kk-bg/95 px-6 pb-3 pt-5 backdrop-blur">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-kk-strong">
            <MicIcon color="#fdfdfd" />
          </div>
          <h1 className="font-serif text-[22px] tracking-[-0.5px] text-kk-ink">{t(lang, 'appName')}</h1>
        </div>
        {profile && (
          <label className="relative flex items-center">
            <span className="sr-only">{t(lang, 'language')}</span>
            <select
              value={lang}
              onChange={(e) => void changeLang(e.target.value as Lang)}
              className="h-10 appearance-none rounded-full border border-kk-line2 bg-white pl-4 pr-9 text-sm font-semibold text-kk-ink outline-none"
            >
              {(Object.keys(LANG_NAMES) as Lang[]).map((l) => (
                <option key={l} value={l}>
                  {LANG_NAMES[l]}
                </option>
              ))}
            </select>
            <svg className="pointer-events-none absolute right-3" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#57534e" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M6 9l6 6 6-6" />
            </svg>
          </label>
        )}
      </div>
      {DEBUG && (
        <>
          <ProviderChips />
          <KeyBanner />
        </>
      )}
    </header>
  );
}
