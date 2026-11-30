import { useEffect, useState } from 'react';
import { api } from '../api';
import { ChoiceButtons, YesNoButtons } from '../components/ChoiceButtons';
import { EntryCard, PendingEntryCard } from '../components/EntryCard';
import { MicButton } from '../components/MicButton';
import { Bars, MicIcon, ShareIcon } from '../components/ui';
import { rupees, t } from '../i18n/ui-strings';
import { useStore } from '../store';
import { onChoice, onDebugText, onMicTap, onYesNo, shareFile, voiceAvailable, whatsappFallback } from '../voice/controller';

import { DEBUG } from '../debug';

export function Home() {
  const lang = useStore((s) => s.profile?.lang ?? 'hi');
  const role = useStore((s) => s.profile?.role);
  const today = useStore((s) => s.today);
  const entries = useStore((s) => s.entries);
  const pendingCards = useStore((s) => s.pendingCards);
  const caption = useStore((s) => s.caption);
  const heard = useStore((s) => s.heard);
  const ui = useStore((s) => s.ui);
  const mic = useStore((s) => s.mic);
  const undoable = useStore((s) => s.undoable);
  const share = useStore((s) => s.share);
  const set = useStore((s) => s.set);
  const refreshEntries = useStore((s) => s.refreshEntries);
  const [now, setNow] = useState(Date.now());
  const [debugText, setDebugText] = useState('');

  useEffect(() => {
    if (!undoable) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [undoable]);

  const undo = async (id: string) => {
    try {
      await api.deleteEntry(id);
    } finally {
      set({ undoable: null });
      await refreshEntries();
    }
  };

  const profit = today.profit;
  const showChoices = ui.pending === 'choose_amount' && ui.choices;
  const showYesNo = ui.yesNo && (ui.pending === 'confirm_large' || ui.pending === 'confirm_share');
  const visible = entries;
  const hint = role === 'vendor' ? t(lang, 'hintVendor') : t(lang, 'hintDriver');

  return (
    <div className="flex flex-col gap-4 px-6" style={{ paddingBottom: showChoices || showYesNo || share ? 520 : 400 }}>
      {DEBUG && (
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (debugText.trim()) void onDebugText(debugText.trim());
            setDebugText('');
          }}
        >
          <input
            value={debugText}
            onChange={(e) => setDebugText(e.target.value)}
            placeholder={t('en', 'typeInstead')}
            aria-label={t('en', 'typeInstead')}
            className="h-12 min-w-0 flex-1 rounded-[14px] border border-kk-line2 bg-white px-3.5 outline-none"
          />
          <button className="kk-btn h-12 px-4" aria-label="Send">
            →
          </button>
        </form>
      )}

      <section aria-label={t(lang, 'todayProfit')} className="kk-card rounded-[20px] px-5 pb-4 pt-5">
        <p className="kk-eyebrow">
          {t(lang, 'todayProfit')}
          {profit < 0 ? ` · ${t(lang, 'loss')}` : ''}
        </p>
        <p className={`mt-1 font-serif text-[52px] leading-[60px] tracking-[-1px] ${profit >= 0 ? 'text-kk-ink' : 'text-kk-red'}`}>
          {profit < 0 ? '−' : ''}
          {rupees(profit)}
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <div className="flex flex-col gap-0.5 rounded-xl bg-kk-greenLt px-3.5 py-2.5">
            <span className="text-[13px] text-kk-greenDk">{t(lang, 'income')}</span>
            <span className="font-serif text-[22px] leading-7 text-kk-greenDk">+{rupees(today.income)}</span>
          </div>
          <div className="flex flex-col gap-0.5 rounded-xl border border-kk-line bg-kk-surface2 px-3.5 py-2.5">
            <span className="text-[13px] text-kk-meta">{t(lang, 'expense')}</span>
            <span className="font-serif text-[22px] leading-7 text-kk-ink">−{rupees(today.expense)}</span>
          </div>
        </div>
      </section>

      {visible.length || pendingCards.length ? (
        <ul className="kk-card px-[18px] py-1" aria-label="Entries">
          {pendingCards.map((c) => (
            <PendingEntryCard key={c.id} clientTs={c.clientTs} lang={lang} />
          ))}
          {visible.map((e, i) => (
            <EntryCard
              key={e.id}
              entry={e}
              lang={lang}
              onUndo={i === 0 && undoable?.id === e.id && undoable.until > now ? () => void undo(e.id) : undefined}
            />
          ))}
        </ul>
      ) : (
        <div className="rounded-2xl border border-dashed border-kk-line2 bg-white px-[18px] py-5 text-center">
          <div className="font-serif text-[26px] leading-9 text-kk-ink">“{hint.replace(/^[^:]*:\s*/, '')}”</div>
          <div className="mt-1 text-sm text-kk-meta">{t(lang, 'noEntries')}</div>
        </div>
      )}

      {/* Bottom dock: what was heard, the reply, answer buttons, mic */}
      <div className="fixed inset-x-0 bottom-[calc(60px+env(safe-area-inset-bottom))] z-20 border-t border-kk-line bg-kk-bg/95 pb-4 pt-4 backdrop-blur">
        <div className="mx-auto flex max-w-[440px] flex-col gap-3 px-6">
          {heard && (
            <div className="flex justify-end">
              <div className="max-w-[85%] truncate rounded-[14px_14px_4px_14px] border border-kk-line bg-kk-surface2 px-3.5 py-2 text-[15px] leading-[21px] text-kk-strong">
                {t(lang, 'heard')}: “{heard}”
              </div>
            </div>
          )}
          {caption && (
            <div className="flex items-start gap-2.5" aria-live="polite">
              <span className="flex h-8 w-8 flex-none items-center justify-center rounded-full bg-kk-strong">
                <MicIcon size={14} color="#fdfdfd" />
              </span>
              <div className="rounded-[4px_14px_14px_14px] border border-kk-line bg-kk-bubble px-3.5 py-2.5 font-serif text-xl leading-7 text-kk-ink">{caption}</div>
            </div>
          )}
          {showChoices && <ChoiceButtons choices={ui.choices!} onChoose={(n) => void onChoice(n)} />}
          {showYesNo && <YesNoButtons lang={lang} onAnswer={(y) => void onYesNo(y)} />}
          {share && (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={async () => {
                  const ok = await shareFile(share.file, share.text);
                  if (!ok) whatsappFallback(share.file, share.text);
                  set({ share: null });
                }}
                className="kk-btn flex-1"
              >
                <ShareIcon color="#fdfdfd" />
                WhatsApp / {t(lang, 'share')}
              </button>
              <button
                type="button"
                onClick={() => {
                  const a = document.createElement('a');
                  a.href = URL.createObjectURL(share.file);
                  a.download = share.file.name;
                  a.click();
                  set({ share: null });
                }}
                className="kk-btn-outline flex-1"
              >
                PDF {t(lang, 'download')}
              </button>
            </div>
          )}
          <div className="flex flex-col items-center gap-3 pt-1">
            <MicButton onTap={() => void (voiceAvailable() ? onMicTap() : set({ keypadOpen: true }))} />
            {mic === 'listening' ? (
              <div className="flex h-5 items-center gap-2">
                <Bars heights={[8, 14, 18, 10, 15]} />
                <span className="text-sm font-medium text-kk-greenDk">{t(lang, 'listening')}</span>
              </div>
            ) : (
              <p className="h-5 text-sm text-kk-meta">{mic === 'thinking' ? t(lang, 'thinking') : mic === 'speaking' ? t(lang, 'speaking') : hint}</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
