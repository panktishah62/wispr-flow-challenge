import { t } from '../i18n/ui-strings';
import { useStore } from '../store';
import { MicIcon } from './ui';

function Dots() {
  return (
    <span className="flex items-center gap-1.5" aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <span key={i} className="h-[7px] w-[7px] rounded-full bg-kk-green animate-dot" style={{ animationDelay: `${i * 0.2}s` }} />
      ))}
    </span>
  );
}

function SpeakBars() {
  return (
    <span className="flex items-center gap-[3px]" aria-hidden="true">
      {[12, 24, 16, 22, 10].map((h, i) => (
        <span key={i} className="w-1 rounded-sm bg-kk-on animate-wave" style={{ height: h, animationDelay: `${i * 0.12}s` }} />
      ))}
    </span>
  );
}

/** Same 84px button everywhere; green appears only while the app is working on what was said. */
export function MicButton({ onTap, size = 84, disabled }: { onTap: () => void; size?: number; disabled?: boolean }) {
  const mic = useStore((s) => s.mic);
  const lang = useStore((s) => s.profile?.lang ?? 'hi');
  const label =
    mic === 'listening' ? t(lang, 'tapToStop') : mic === 'thinking' ? t(lang, 'thinking') : mic === 'speaking' ? t(lang, 'speaking') : t(lang, 'tapToSpeak');

  return (
    <button
      type="button"
      onClick={onTap}
      disabled={disabled || mic === 'thinking'}
      aria-label={label}
      className={`flex flex-none items-center justify-center rounded-full transition-[box-shadow,background-color] duration-200 focus:outline-none focus-visible:ring-4 focus-visible:ring-kk-green/40 ${
        mic === 'speaking' ? 'bg-kk-green' : 'bg-kk-strong'
      } ${mic === 'listening' ? 'shadow-listen' : 'shadow-float'} ${disabled ? 'opacity-60' : ''}`}
      style={{ width: size, height: size }}
    >
      {mic === 'thinking' ? <Dots /> : mic === 'speaking' ? <SpeakBars /> : <MicIcon size={Math.round(size * 0.38)} color="#fdfdfd" width={1.8} />}
    </button>
  );
}
