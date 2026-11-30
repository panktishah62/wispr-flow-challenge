import { rupees, t } from '../i18n/ui-strings';
import type { Lang } from '../types';

export function ChoiceButtons({ choices, onChoose }: { choices: [number, number]; onChoose: (n: number) => void }) {
  return (
    <div className="flex gap-2">
      {choices.map((n, i) => (
        <button key={`${n}-${i}`} type="button" onClick={() => onChoose(n)} className={`${i === 0 ? 'kk-btn' : 'kk-btn-outline'} flex-1 font-serif text-[26px] font-normal`}>
          {rupees(n)}
        </button>
      ))}
    </div>
  );
}

export function YesNoButtons({ lang, onAnswer }: { lang: Lang; onAnswer: (yes: boolean) => void }) {
  return (
    <div className="flex gap-2.5">
      <button type="button" onClick={() => onAnswer(false)} className="kk-btn-outline flex-1">
        {t(lang, 'no')}
      </button>
      <button type="button" onClick={() => onAnswer(true)} className="kk-btn flex-[1.3]">
        {t(lang, 'yes')}
      </button>
    </div>
  );
}
