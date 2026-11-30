import { useEffect, useState } from 'react';
import { api, deviceId } from '../api';
import { NoticeCard } from '../components/ui';
import { categoryLabel, rupees, t } from '../i18n/ui-strings';
import { useStore } from '../store';
import type { Period, Summary as SummaryData } from '../types';
import { shareReportForMonth } from '../voice/controller';

const PERIODS: Period[] = ['today', 'week', 'month'];

function Big({ label, value, tone }: { label: string; value: number; tone: 'green' | 'ink' | 'auto' }) {
  const color = tone === 'green' ? 'text-kk-greenDk' : tone === 'ink' ? 'text-kk-ink' : value >= 0 ? 'text-kk-ink' : 'text-kk-red';
  const bg = tone === 'green' ? 'bg-kk-greenLt border-transparent' : 'bg-white border-kk-line2';
  return (
    <div className={`min-w-0 rounded-2xl border px-3 py-3 ${bg}`}>
      <p className={`text-[13px] ${tone === 'green' ? 'text-kk-greenDk' : 'text-kk-meta'}`}>{label}</p>
      <p className={`font-serif tracking-[-0.5px] ${color} ${rupees(value).length > 8 ? 'text-xl' : 'text-[24px]'}`}>
        {value < 0 ? '−' : ''}
        {rupees(value)}
      </p>
    </div>
  );
}

export function Summary() {
  const lang = useStore((s) => s.profile?.lang ?? 'hi');
  const entriesCount = useStore((s) => s.entries.length);
  const [period, setPeriod] = useState<Period>('today');
  const [data, setData] = useState<SummaryData | null>(null);
  const [error, setError] = useState('');
  const [sharing, setSharing] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setError('');
    api
      .summary(period)
      .then((d) => !cancelled && setData(d))
      .catch((e) => !cancelled && setError((e as Error).message));
    return () => {
      cancelled = true;
    };
  }, [period, entriesCount]);

  const maxAbs = Math.max(1, ...(data?.byDay.map((d) => Math.abs(d.profit)) ?? [1]));

  const shareReport = async () => {
    setSharing(true);
    try {
      const month = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }).slice(0, 7);
      await shareReportForMonth(month);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSharing(false);
    }
  };

  return (
    <div className="flex flex-col gap-4 px-6 pb-28">
      <div role="tablist" className="flex gap-2">
        {PERIODS.map((p) => (
          <button
            key={p}
            role="tab"
            type="button"
            aria-selected={period === p}
            onClick={() => setPeriod(p)}
            className={`h-11 flex-1 rounded-full border text-[15px] font-semibold ${
              period === p ? 'border-kk-strong bg-kk-strong text-kk-on' : 'border-kk-line2 bg-white text-kk-ink'
            }`}
          >
            {t(lang, p)}
          </button>
        ))}
      </div>

      {error && <NoticeCard tone="none" text={error} />}

      {data && (
        <>
          <div className="grid grid-cols-3 gap-2">
            <Big label={t(lang, 'income')} value={data.income} tone="green" />
            <Big label={t(lang, 'expense')} value={data.expense} tone="ink" />
            <Big label={data.profit >= 0 ? t(lang, 'profit') : t(lang, 'loss')} value={data.profit} tone="auto" />
          </div>
          {period === 'today' && data.compare && data.compare.diff > 0 && (
            <p className="text-center text-sm text-kk-meta">
              <span className={data.compare.more ? 'text-kk-greenDk' : 'text-kk-red'}>{data.compare.more ? '▲' : '▼'}</span> {rupees(data.compare.diff)}{' '}
              {t(lang, data.compare.more ? 'moreThanYesterday' : 'lessThanYesterday')}
            </p>
          )}

          {data.byDay.length > 1 && (
            <section className="kk-card px-[18px] py-4">
              <h2 className="kk-eyebrow mb-3">{t(lang, 'daily')}</h2>
              <ul className="flex flex-col gap-1.5">
                {[...data.byDay].reverse().map((d) => (
                  <li key={d.date} className="flex items-center gap-2.5 text-[13px]">
                    <span className="w-14 flex-none tabular-nums text-kk-meta">
                      {new Date(`${d.date}T12:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                    </span>
                    <div className="h-2.5 flex-1 rounded-full bg-kk-surface2">
                      <div
                        className={`h-2.5 rounded-full ${d.profit >= 0 ? 'bg-kk-green' : 'bg-kk-red'}`}
                        style={{ width: `${(Math.abs(d.profit) / maxAbs) * 100}%` }}
                      />
                    </div>
                    <span className={`w-16 flex-none text-right font-semibold tabular-nums ${d.profit >= 0 ? 'text-kk-ink' : 'text-kk-red'}`}>
                      {d.profit < 0 ? '−' : ''}
                      {rupees(d.profit)}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {data.byCategory.length > 0 && (
            <section className="kk-card px-[18px] py-2">
              <h2 className="kk-eyebrow pb-1 pt-3">{t(lang, 'byCategory')}</h2>
              <ul>
                {data.byCategory.map((c) => (
                  <li key={`${c.type}-${c.category}`} className="flex items-center justify-between border-b border-kk-line py-3 text-base last:border-b-0">
                    <span className="font-semibold tracking-[-0.2px]">{categoryLabel(lang, c.category)}</span>
                    <span
                      className={`flex h-7 items-center rounded-full px-2.5 text-[13px] font-medium tabular-nums ${
                        c.type === 'income' ? 'bg-kk-greenLt text-kk-greenDk' : 'border border-kk-line bg-kk-surface2 text-kk-strong'
                      }`}
                    >
                      {c.type === 'income' ? '+' : '−'}
                      {rupees(c.amount)}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}

      <button type="button" onClick={() => void shareReport()} disabled={sharing} className="kk-btn">
        {t(lang, 'loanPdf')}
      </button>
      <a href={`/api/report.pdf?device=${encodeURIComponent(deviceId())}`} target="_blank" rel="noreferrer" className="kk-btn-outline -mt-1.5">
        PDF {t(lang, 'download')}
      </a>
    </div>
  );
}
