import { t } from '../i18n/ui-strings';
import { useStore } from '../store';
import { hasBrowserStt } from '../voice/browserStt';

export function KeyBanner() {
  const config = useStore((s) => s.config);
  const lang = useStore((s) => s.profile?.lang ?? 'hi');
  const online = useStore((s) => s.online);
  if (!config) return null;

  const noServerStt = !config.stt.wispr && !config.stt.sarvam;
  const browser = hasBrowserStt();

  return (
    <div className="space-y-1">
      {!online && (
        <p role="status" className="rounded-lg bg-slate-700 px-3 py-1.5 text-sm font-medium text-white">
          ⚠ Offline · {t(lang, 'pending')}
        </p>
      )}
      {noServerStt && browser && (
        <p role="status" className="rounded-lg bg-yellow-100 px-3 py-1.5 text-sm font-medium text-yellow-900 ring-1 ring-yellow-300">
          ⚠ {t('en', 'keyBannerBrowser')}
        </p>
      )}
      {noServerStt && !browser && (
        <p role="alert" className="rounded-lg bg-red-100 px-3 py-1.5 text-sm font-medium text-red-900 ring-1 ring-red-300">
          ⛔ {t('en', 'keyBannerNone')} · {t(lang, 'keyBannerNone')}
        </p>
      )}
      {!config.tts && (
        <p role="status" className="rounded-lg bg-yellow-50 px-3 py-1 text-xs text-yellow-900 ring-1 ring-yellow-200">
          {t('en', 'ttsMissing')}
        </p>
      )}
    </div>
  );
}
