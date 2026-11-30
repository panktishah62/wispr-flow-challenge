import { categoryLabel, itemLabel, rupees, t, unitLabel } from '../i18n/ui-strings';
import type { Entry, Lang } from '../types';
import { UndoIcon } from './ui';

function time(ts: string): string {
  return new Date(ts).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });
}

const PLATFORM: Record<string, string> = { uber: 'Uber', ola: 'Ola', rapido: 'Rapido', nammayatri: 'Namma Yatri' };

function label(e: Entry, lang: Lang): string {
  const qty = e.qty ? `${Number.isInteger(e.qty) ? e.qty : e.qty.toFixed(1)} ${e.unit ? unitLabel(lang, e.unit) : ''}`.trim() : '';
  if (e.category === 'stock_out') return `${e.item ? itemLabel(lang, e.item) : ''} ${categoryLabel(lang, 'stock_out')}`.trim();
  if (e.category === 'stock') return [e.item ? itemLabel(lang, e.item) : categoryLabel(lang, 'stock'), qty].filter(Boolean).join(' · ');
  if (e.category === 'sale') return [categoryLabel(lang, 'sale'), qty].filter(Boolean).join(' · ');
  if (e.category === 'ride') {
    const p = e.platform && PLATFORM[e.platform];
    return [categoryLabel(lang, 'ride'), p].filter(Boolean).join(' · ');
  }
  return categoryLabel(lang, e.category);
}

export function EntryCard({ entry, lang, onUndo }: { entry: Entry; lang: Lang; onUndo?: () => void }) {
  const income = entry.type === 'income';
  const event = entry.type === 'event';
  return (
    <li className="flex items-center gap-3 border-b border-kk-line py-3.5 last:border-b-0">
      <span
        className={`flex h-9 w-9 flex-none items-center justify-center rounded-full text-lg font-semibold ${
          event ? 'bg-kk-amberLt text-kk-amber' : income ? 'bg-kk-greenLt text-kk-greenDk' : 'border border-kk-line bg-kk-surface2 text-kk-ink'
        }`}
        aria-hidden="true"
      >
        {event ? '!' : income ? '+' : '−'}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <p className="truncate text-base font-semibold tracking-[-0.2px] text-kk-strong">{label(entry, lang)}</p>
          {!event && (
            <p className={`flex-none font-serif text-[22px] leading-7 ${income ? 'text-kk-greenDk' : 'text-kk-ink'}`}>
              {income ? '+' : '−'}
              {rupees(entry.amount)}
            </p>
          )}
        </div>
        <div className="flex items-center justify-between gap-2 text-[13px] text-kk-meta">
          <span className="truncate">
            {time(entry.ts)}
            {entry.payment === 'upi' ? ' · UPI' : entry.payment === 'cash' ? ` · ${t(lang, 'cash')}` : ''}
            {entry.input_mode === 'keypad' ? ' · ⌨' : ''}
            {entry.transcript ? ` · “${entry.transcript}”` : ''}
          </span>
          {onUndo && (
            <button
              type="button"
              onClick={onUndo}
              className="flex h-8 flex-none items-center gap-1.5 rounded-full border border-kk-line2 bg-white px-3 text-[13px] font-medium text-kk-ink"
            >
              <UndoIcon size={14} />
              {t(lang, 'undo').replace(/^↩\s*/, '')}
            </button>
          )}
        </div>
      </div>
    </li>
  );
}

export function PendingEntryCard({ clientTs, lang }: { clientTs: string; lang: Lang }) {
  return (
    <li className="flex items-center gap-3 border-b border-kk-line py-3.5 text-kk-meta last:border-b-0">
      <span className="flex h-9 w-9 flex-none items-center justify-center rounded-full border border-dashed border-kk-line2 bg-kk-surface2" aria-hidden="true">
        <span className="h-2 w-2 animate-dot rounded-full bg-kk-amber" />
      </span>
      <div className="flex-1">
        <p className="text-base font-semibold text-kk-ink">{t(lang, 'pending')}</p>
        <p className="text-[13px]">{time(clientTs)}</p>
      </div>
    </li>
  );
}
