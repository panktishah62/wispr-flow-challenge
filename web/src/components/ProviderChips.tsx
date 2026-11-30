import { useStore } from '../store';
import { hasBrowserStt } from '../voice/browserStt';

function Chip({ label, value, ok }: { label: string; value: string; ok: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ${
        ok ? 'bg-emerald-50 text-emerald-800 ring-emerald-300' : 'bg-amber-50 text-amber-900 ring-amber-300'
      }`}
    >
      {label}: {value}
    </span>
  );
}

/** Developer mode only: which providers are active, e.g. "STT: Wispr · NLU: rules · TTS: Sarvam". */
export function ProviderChips() {
  const config = useStore((s) => s.config);
  const lastNlu = useStore((s) => s.lastNlu);
  const lastStt = useStore((s) => s.lastStt);
  if (!config) return null;

  const { wispr, sarvam } = config.stt;
  let stt = 'none';
  if (wispr || sarvam) {
    const primary = config.sttPrimary === 'wispr' && wispr ? 'Wispr' : 'Sarvam';
    const other = primary === 'Wispr' ? (sarvam ? 'Sarvam' : '') : wispr ? 'Wispr' : '';
    stt = other ? `${primary}${config.dualCheck ? ' + ' : ' → '}${other}` : primary;
  } else if (hasBrowserStt()) stt = 'Browser';

  const nlu = config.llm ? (lastNlu === 'llm' ? 'LLM (Sarvam)' : 'rules + LLM') : 'rules';
  const tts = config.tts ? 'Sarvam' : 'Browser';

  return (
    <div className="flex flex-wrap gap-1" aria-label="Active providers">
      <Chip label="STT" value={lastStt === 'browser' && !(wispr || sarvam) ? 'Browser' : stt} ok={wispr || sarvam} />
      <Chip label="NLU" value={nlu} ok />
      <Chip label="TTS" value={tts} ok={config.tts} />
    </div>
  );
}
