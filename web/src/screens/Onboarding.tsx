import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { api } from '../api';
import { MicButton } from '../components/MicButton';
import {
  AssistantBubble,
  AutoIcon,
  BackIcon,
  Bars,
  CheckIcon,
  EditIcon,
  MicIcon,
  NoticeCard,
  PersonIcon,
  ReplayChip,
  SearchIcon,
  SpeakerIcon,
  StallIcon,
  StepHeader,
  UndoIcon,
} from '../components/ui';
import { LANGUAGE_ROWS, o, practicePhrase, yesNoOf } from '../i18n/onboarding-strings';
import { LANG_NAMES, categoryLabel, rupees, t } from '../i18n/ui-strings';
import { useStore } from '../store';
import type { Lang, OnboardingResponse, Role, VoiceResponse } from '../types';
import { captureTranscript, stopCapture, voiceAvailable } from '../voice/controller';
import { playReply, speakSample, stopPlayback } from '../voice/player';

type Step = 'welcome' | 'lang' | 'mic' | 'name' | 'role' | 'plate_price' | 'practice' | 'done';
type ServerStep = 'name' | 'role' | 'plate_price';
type Notice = { tone: 'noise' | 'none' | 'blocked'; text: string } | null;

const PROGRESS: Partial<Record<Step, number>> = { lang: 1, mic: 2, name: 3, role: 4, plate_price: 5 };
const PLATE_CHIPS = [20, 25, 30, 40, 50];
const DANDA_LANGS: Lang[] = ['hi', 'mr', 'bn', 'pa', 'od'];

function Page({ children, pad = 'pt-5' }: { children: ReactNode; pad?: string }) {
  return (
    <main className={`mx-auto flex min-h-[100dvh] w-full max-w-[440px] flex-col bg-kk-bg px-7 pb-8 text-kk-strong ${pad}`}>{children}</main>
  );
}

function Spacer() {
  return <div className="flex-1" />;
}

export function Onboarding() {
  const set = useStore((s) => s.set);
  const profile = useStore((s) => s.profile);
  const mic = useStore((s) => s.mic);
  const refreshEntries = useStore((s) => s.refreshEntries);
  const dataReset = useStore((s) => s.dataReset);

  const resumeAtRole = !!profile?.name && !profile.role;
  const [step, setStep] = useState<Step>(resumeAtRole ? 'role' : 'welcome');
  const [lang, setLang] = useState<Lang>(profile?.lang ?? dataReset ?? 'hi');
  const [query, setQuery] = useState('');
  const [prompt, setPrompt] = useState<{ text: string; audio: string | null }>({ text: '', audio: null });
  const [heardName, setHeardName] = useState<string | null>(null);
  const [heardText, setHeardText] = useState('');
  const [price, setPrice] = useState<number>(profile?.plate_price ?? 30);
  const [savedPrice, setSavedPrice] = useState<number | null>(null);
  const [typing, setTyping] = useState(false);
  const [typed, setTyped] = useState('');
  const [practice, setPractice] = useState<{ heard: string; res: VoiceResponse } | null>(null);
  const [voiceOff, setVoiceOff] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice>(dataReset ? { tone: 'none', text: t(dataReset, 'dataReset') } : null);

  const stepRef = useRef<Step>(step);
  stepRef.current = step;
  const heardNameRef = useRef<string | null>(null);
  heardNameRef.current = heardName;
  /** Server reply waiting to be shown on the next screen (e.g. ask_name before the mic screen). */
  const held = useRef<OnboardingResponse | null>(null);
  /** Bubble text per step, so Back restores the question. */
  const prompts = useRef<Partial<Record<Step, { text: string; audio: string | null }>>>({});
  const misses = useRef(0);

  const voiceOffRef = useRef(voiceOff);
  voiceOffRef.current = voiceOff;
  const canListen = !voiceOff && voiceAvailable();
  const canListenNow = () => !voiceOffRef.current && voiceAvailable();
  const role: Role | null = profile?.role ?? null;

  const go = (s: Step) => {
    stopCapture();
    stopPlayback();
    set({ mic: 'idle', dataReset: null });
    setNotice(null);
    setTyping(false);
    setTyped('');
    misses.current = 0;
    const p = prompts.current[s];
    if (p) setPrompt(p);
    setStep(s);
  };

  const speak = async (text: string, audio: string | null, l: Lang = lang) => {
    set({ mic: 'speaking' });
    await playReply(text, audio, l);
    if (useStore.getState().mic === 'speaking') set({ mic: 'idle' });
  };

  /** Show a server reply as the question on `s`, say it, then listen. */
  const ask = async (s: Step, res: OnboardingResponse) => {
    const p = { text: res.replyText, audio: res.replyAudio };
    prompts.current[s] = p;
    setPrompt(p);
    if (stepRef.current !== s) go(s);
    stepRef.current = s;
    await speak(res.replyText, res.replyAudio);
    if (stepRef.current === s && canListenNow()) void listen(s);
  };

  const fail = (e: unknown) => setNotice({ tone: 'none', text: (e as Error).message || t(lang, 'serverError') });

  const call = async <T,>(fn: () => Promise<T>): Promise<T | null> => {
    setBusy(true);
    setNotice(null);
    try {
      return await fn();
    } catch (e) {
      fail(e);
      return null;
    } finally {
      setBusy(false);
    }
  };

  // Resuming with a name but no role: fetch the role question again (re-saves the same name).
  useEffect(() => {
    if (!resumeAtRole || !profile?.name) return;
    void call(() => api.onboarding({ step: 'name', lang, text: profile.name! })).then((res) => {
      if (res?.profile) set({ profile: res.profile });
      if (res) void ask('role', res);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---------------- listening ----------------

  const listen = async (s: Step) => {
    setNotice(null);
    const quiet = s === 'name' && !!heardNameRef.current;
    const text = await captureTranscript();
    if (stepRef.current !== s) return;
    if (text === null) {
      setNotice({ tone: 'blocked', text: t(lang, 'micError') });
      return;
    }
    if (!text.trim()) {
      if (quiet) return;
      misses.current += 1;
      setNotice({ tone: 'none', text: t(lang, 'noSpeech') });
      if (misses.current >= 3) setTyping(true);
      return;
    }
    misses.current = 0;
    await onHeard(s, text.trim());
  };

  const onHeard = async (s: Step, text: string) => {
    if (s === 'name') {
      if (heardNameRef.current) {
        const yn = yesNoOf(text);
        if (yn === 'yes') return confirmName();
        if (yn === 'no') return retryName();
      }
      return submitName(text);
    }
    if (s === 'role') return submitRole({ text });
    if (s === 'plate_price') return submitPlate(text);
    if (s === 'practice') return runPractice(text);
  };

  const micTap = () => {
    if (mic === 'listening') stopCapture();
    else if (mic === 'thinking') return;
    else {
      if (mic === 'speaking') {
        stopPlayback();
        set({ mic: 'idle' });
      }
      void listen(step);
    }
  };

  // ---------------- steps ----------------

  const chooseLang = async () => {
    const res = await call(() => api.onboarding({ step: 'start', lang }));
    if (!res) return;
    if (res.profile) set({ profile: res.profile });
    document.documentElement.lang = lang;
    held.current = res;
    go('mic');
  };

  const toName = async (micOk: boolean, blocked = false) => {
    setVoiceOff(!micOk);
    voiceOffRef.current = !micOk;
    let res = held.current;
    if (!res) res = await call(() => api.onboarding({ step: 'start', lang }));
    if (!res) return;
    held.current = null;
    setHeardName(null);
    go('name');
    stepRef.current = 'name';
    setTyping(!micOk);
    if (blocked) setNotice({ tone: 'blocked', text: t(lang, 'micError') });
    await ask('name', res);
  };

  const enableMic = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((tr) => tr.stop());
      await toName(true);
    } catch {
      await toName(false, true);
    }
  };

  const submitName = async (text: string) => {
    const res = await call(() => api.onboarding({ step: 'name', lang, text }));
    if (!res) return;
    if (res.profile) set({ profile: res.profile });
    if (res.ok && res.next === 'role') {
      held.current = res;
      setTyping(false);
      setTyped('');
      setHeardName(res.profile?.name ?? text);
      heardNameRef.current = res.profile?.name ?? text;
      if (canListenNow()) void listen('name');
    } else {
      await ask('name', res);
    }
  };

  const confirmName = async () => {
    stopCapture();
    const res = held.current;
    held.current = null;
    setHeardName(null);
    if (res) await ask('role', res);
  };

  const retryName = () => {
    stopCapture();
    held.current = null;
    setHeardName(null);
    heardNameRef.current = null;
    if (canListenNow()) void listen('name');
    else setTyping(true);
  };

  const submitRole = async (body: { text?: string; role?: Role }) => {
    stopCapture();
    const res = await call(() => api.onboarding({ step: 'role', lang, ...body }));
    if (!res) return;
    if (res.profile) set({ profile: res.profile });
    if (res.next === 'plate_price') {
      setHeardText('');
      setSavedPrice(null);
      setPrice(res.profile?.plate_price ?? 30);
      await ask('plate_price', res);
    } else if (res.next === 'done') {
      held.current = res;
      setPractice(null);
      go('practice');
    } else await ask('role', res);
  };

  const submitPlate = async (text: string) => {
    const res = await call(() => api.onboarding({ step: 'plate_price', lang, text }));
    if (!res) return;
    if (res.profile) set({ profile: res.profile });
    if (res.ok && res.profile?.plate_price) {
      held.current = res;
      setHeardText(text);
      setPrice(res.profile.plate_price);
      setSavedPrice(res.profile.plate_price);
      setTyping(false);
    } else await ask('plate_price', res);
  };

  const savePlate = async () => {
    stopCapture();
    if (savedPrice !== price || !held.current) {
      const res = await call(() => api.onboarding({ step: 'plate_price', lang, text: String(price) }));
      if (!res) return;
      if (res.profile) set({ profile: res.profile });
      if (!res.ok) return ask('plate_price', res);
      held.current = res;
    }
    setPractice(null);
    go('practice');
  };

  const runPractice = async (text: string) => {
    set({ mic: 'thinking' });
    const res = await call(() => api.text({ text, lang, source: 'browser', practice: true }));
    set({ mic: 'idle' });
    if (!res) return;
    setPractice({ heard: text, res });
    await speak(res.replyText, res.replyAudio);
  };

  const toDone = async () => {
    go('done');
    const res = held.current;
    if (res) {
      prompts.current.done = { text: res.replyText, audio: res.replyAudio };
      setPrompt(prompts.current.done);
      await speak(res.replyText, res.replyAudio);
    }
  };

  const finish = async (demo: boolean) => {
    stopPlayback();
    setBusy(true);
    try {
      if (demo && profile?.role) {
        await api.demoSeed(profile.role);
        const p = await api.getProfile();
        if (p) set({ profile: p });
      }
      await refreshEntries();
      set({ screen: 'home', caption: prompts.current.done?.text ?? prompt.text });
    } finally {
      setBusy(false);
      set({ onboarding: false });
    }
  };

  const back = () => {
    if (step === 'lang') go('welcome');
    else if (step === 'mic') go('lang');
    else if (step === 'name') {
      setHeardName(null);
      go('mic');
    } else if (step === 'role') {
      setHeardName(null);
      go('name');
    } else if (step === 'plate_price') go('role');
    else if (step === 'practice') go(role === 'vendor' ? 'plate_price' : 'role');
  };

  // ---------------- shared bits ----------------

  const noticeCard = notice && (
    <div className="mt-4">
      <NoticeCard
        tone={notice.tone}
        text={notice.text}
        actions={
          notice.tone === 'blocked' ? (
            <>
              <button type="button" className="kk-btn h-11 flex-1" onClick={() => void enableMic()}>
                {o(lang, 'micEnable')}
              </button>
              <button
                type="button"
                className="kk-btn-outline h-11 flex-1"
                onClick={() => {
                  setNotice(null);
                  setTyping(true);
                }}
              >
                {t(lang, 'manualEntry')}
              </button>
            </>
          ) : undefined
        }
      />
    </div>
  );

  const typedForm = (s: ServerStep | 'practice', placeholder: string, numeric = false) => (
    <form
      className="flex w-full gap-2"
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        const v = typed.trim();
        if (!v) return;
        stopCapture();
        if (s === 'name') void submitName(v);
        else if (s === 'role') void submitRole({ text: v });
        else if (s === 'plate_price') void submitPlate(v);
        else void runPractice(v);
      }}
    >
      <input
        value={typed}
        onChange={(e) => setTyped(e.target.value)}
        inputMode={numeric ? 'numeric' : 'text'}
        placeholder={placeholder}
        aria-label={placeholder}
        autoFocus
        className="h-[54px] min-w-0 flex-1 rounded-[14px] border border-kk-line2 bg-white px-4 text-base outline-none focus:border-kk-strong"
      />
      <button type="submit" disabled={busy} className="kk-btn px-5">
        {t(lang, 'next')}
      </button>
    </form>
  );

  const listeningLine = (
    <div className="flex h-6 items-center gap-2">
      <Bars heights={[8, 16, 22, 12, 18]} />
      <span className="text-[15px] font-medium text-kk-greenDk">{t(lang, 'listening')}</span>
    </div>
  );

  const header = PROGRESS[step] ? <StepHeader step={PROGRESS[step]!} onBack={back} backLabel={o(lang, 'back')} /> : null;

  // ---------------- screens ----------------

  if (step === 'welcome') {
    return (
      <Page pad="pt-7">
        <div className="flex items-center gap-2.5 pt-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-kk-strong">
            <MicIcon color="#fdfdfd" />
          </div>
          <div className="font-serif text-[22px] tracking-[-0.5px] text-kk-ink">कमाई खाता</div>
        </div>

        <div className="kk-card mt-9 flex flex-col gap-3.5 rounded-[20px] px-[18px] py-[22px]" aria-hidden="true">
          <div className="flex items-end gap-2.5">
            <div className="flex h-8 w-8 flex-none items-center justify-center rounded-full bg-kk-avatar">
              <PersonIcon size={16} width={1.8} />
            </div>
            <div className="rounded-[14px_14px_14px_4px] border border-kk-line bg-kk-surface2 px-3.5 py-2.5 text-base leading-[23px]">“Uber राइड 320, कैश”</div>
          </div>
          <div className="flex items-center gap-2 pl-[42px]">
            <Bars heights={[10, 18, 12, 20, 8]} />
            <span className="text-[13px] tracking-[-0.1px] text-kk-meta">2 सेकंड में लिख गया</span>
          </div>
          <div className="flex items-center justify-between rounded-xl bg-kk-greenLt px-3.5 py-3">
            <div className="flex flex-col gap-0.5">
              <span className="text-base font-semibold text-kk-strong">राइड · Uber</span>
              <span className="text-[13px] text-kk-greenDk">कैश · अभी</span>
            </div>
            <span className="font-serif text-[26px] text-kk-greenDk">+₹320</span>
          </div>
        </div>

        {noticeCard}
        <Spacer />
        <h1 className="font-serif text-[34px] leading-[46px] tracking-[-1px] text-kk-ink">
          बोलिए, हिसाब
          <br />
          <span className="italic text-kk-green">लिख गया।</span>
        </h1>
        <p className="mt-3 text-base leading-6 text-kk-meta">ऑटो और ठेले वालों के लिए आवाज़ वाला खाता। न टाइप करना, न कॉपी-पेन रखना।</p>
        <button type="button" className="kk-btn mt-7" onClick={() => go('lang')}>
          शुरू करें
        </button>
        <div className="mt-3.5 text-center text-sm text-kk-meta">हिंदी, বাংলা, தமிழ் समेत 11 भाषाओं में</div>
      </Page>
    );
  }

  if (step === 'lang') {
    const q = query.trim().toLowerCase();
    const rows = LANGUAGE_ROWS.filter((r) => !q || LANG_NAMES[r.id].toLowerCase().includes(q) || r.en.toLowerCase().includes(q));
    return (
      <Page>
        {header}
        <h1 className="mt-5 font-serif text-[28px] leading-9 tracking-[-0.8px] text-kk-ink">
          आप किस भाषा में
          <br />
          बोलेंगे?
        </h1>
        <p className="mt-1.5 text-sm leading-5 text-kk-meta">11 भाषाएँ। English शब्द मिलाकर भी बोल सकते हैं।</p>
        <label className="mt-4 flex h-12 items-center gap-2.5 rounded-[14px] border border-kk-line2 bg-white px-3.5">
          <SearchIcon color="#6b6b64" />
          <span className="sr-only">भाषा खोजें</span>
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="भाषा खोजें · Search language"
            className="h-11 min-w-0 flex-1 border-0 bg-transparent text-base outline-none"
          />
        </label>
        <div className="kk-card mt-3 min-h-0 flex-1 overflow-y-auto" style={{ maxHeight: 'calc(100dvh - 330px)' }}>
          {rows.map((r, i) => {
            const sel = r.id === lang;
            return (
              <div
                key={r.id}
                className={`flex items-center gap-3 py-1.5 pl-[18px] pr-3 ${i < rows.length - 1 ? 'border-b border-kk-line' : ''} ${sel ? 'bg-kk-surface2' : 'bg-white'}`}
              >
                <button
                  type="button"
                  onClick={() => setLang(r.id)}
                  aria-pressed={sel}
                  className="flex min-h-14 min-w-0 flex-1 items-center gap-3.5 text-left"
                >
                  <span
                    className={`flex h-6 w-6 flex-none items-center justify-center rounded-full ${sel ? 'bg-kk-green' : 'border-[1.5px] border-kk-ink4 bg-white'}`}
                  >
                    {sel && <CheckIcon size={12} color="#fdfdfd" width={3.5} />}
                  </span>
                  <span className="flex min-w-0 flex-col gap-px">
                    <span className="text-lg font-medium leading-[26px] text-kk-strong">{LANG_NAMES[r.id]}</span>
                    <span className="text-[13px] leading-[18px] text-kk-meta">{r.en}</span>
                  </span>
                </button>
                <button
                  type="button"
                  aria-label={`${r.en} sample`}
                  onClick={() => void speakSample(o(r.id, 'cta'), r.id)}
                  className="flex h-11 w-11 flex-none items-center justify-center rounded-xl border border-kk-line bg-kk-surface2"
                >
                  <SpeakerIcon size={16} width={1.8} />
                </button>
              </div>
            );
          })}
          {rows.length === 0 && (
            <div className="flex flex-col gap-1 px-[18px] py-7 text-center">
              <span className="text-base font-semibold">कोई भाषा नहीं मिली</span>
              <span className="text-sm text-kk-meta">दूसरा नाम लिखकर देखिए, जैसे “Tamil” या “தமிழ்”</span>
            </div>
          )}
        </div>
        {noticeCard}
        <button type="button" disabled={busy} className="kk-btn mt-4 flex-none" onClick={() => void chooseLang()}>
          {o(lang, 'cta')}
        </button>
      </Page>
    );
  }

  if (step === 'mic') {
    return (
      <Page>
        {header}
        <div className="relative mt-5 flex h-[180px] items-center justify-center" aria-hidden="true">
          <div className="absolute h-[180px] w-[180px] rounded-full border border-kk-line" />
          <div className="absolute h-[136px] w-[136px] rounded-full bg-kk-greenLt" />
          <div className="relative flex h-[92px] w-[92px] items-center justify-center rounded-full bg-kk-strong shadow-float">
            <MicIcon size={40} color="#fdfdfd" width={1.8} />
          </div>
        </div>
        <h1 className="mt-[22px] font-serif text-[30px] leading-10 tracking-[-0.8px] text-kk-ink">
          {o(lang, 'micTitle1')}
          <br />
          <span className="italic text-kk-green">{o(lang, 'micTitle2')}</span>
        </h1>
        <p className="mt-2.5 text-base leading-6 text-kk-meta">{o(lang, 'micBody')}</p>
        <div className="mt-[22px] flex flex-col gap-3">
          {[
            { icon: <SpeakerIcon width={1.8} />, text: o(lang, 'micPoint1') },
            { icon: <UndoIcon width={1.8} />, text: o(lang, 'micPoint2') },
          ].map((p) => (
            <div key={p.text} className="flex items-center gap-3">
              <span className="flex h-9 w-9 flex-none items-center justify-center rounded-lg bg-kk-avatar">{p.icon}</span>
              <span className="text-[15px] leading-[21px]">{p.text}</span>
            </div>
          ))}
        </div>
        <Spacer />
        {noticeCard}
        <button type="button" disabled={busy} className="kk-btn mt-4" onClick={() => void enableMic()}>
          <MicIcon color="#fdfdfd" />
          {o(lang, 'micEnable')}
        </button>
        <p className="mt-2.5 text-center text-[13px] leading-[18px] text-kk-meta">{o(lang, 'micAllowHint')}</p>
        <button type="button" disabled={busy} className="mt-1.5 flex h-11 items-center justify-center text-[15px] font-semibold text-kk-ink" onClick={() => void toName(false)}>
          {o(lang, 'micSkip')}
        </button>
      </Page>
    );
  }

  if (step === 'name') {
    return (
      <Page>
        {header}
        <div className="mt-7">
          <AssistantBubble text={prompt.text || t(lang, 'speakName')}>
            {prompt.text && <ReplayChip label={o(lang, 'replay')} onClick={() => void speak(prompt.text, prompt.audio)} />}
          </AssistantBubble>
        </div>

        <div className="flex flex-1 flex-col items-center justify-center gap-2.5 py-6 text-center">
          {typing ? (
            typedForm('name', t(lang, 'name'))
          ) : heardName && mic !== 'thinking' ? (
            <>
              <span className="kk-eyebrow">{o(lang, 'heardLabel')}</span>
              <div className="font-serif text-[44px] leading-[56px] tracking-[-1px] text-kk-ink">{heardName}</div>
              <button
                type="button"
                className="flex h-11 items-center gap-1.5 text-sm text-kk-meta"
                onClick={() => {
                  stopCapture();
                  setTyped(heardName);
                  setTyping(true);
                }}
              >
                <EditIcon size={14} color="#57534e" />
                {o(lang, 'editTyped')}
              </button>
            </>
          ) : mic === 'listening' ? (
            <>
              <div className="flex h-14 items-center">
                <Bars heights={[18, 34, 50, 28, 42, 22, 12]} width={5} gap={5} />
              </div>
              <div className="text-base font-medium text-kk-greenDk">{t(lang, 'listening')}</div>
              <div className="text-sm leading-5 text-kk-meta">{o(lang, 'nameListenHint')}</div>
            </>
          ) : mic === 'thinking' || busy ? (
            <div className="text-base font-medium text-kk-meta">{t(lang, 'thinking')}</div>
          ) : (
            canListen && <div className="text-sm text-kk-meta">{t(lang, 'tapToSpeak')}</div>
          )}
          {!typing && !heardName && (
            <button type="button" className="mt-1 flex h-11 items-center gap-1.5 text-sm text-kk-meta" onClick={() => setTyping(true)}>
              <EditIcon size={14} color="#57534e" />
              {t(lang, 'orType')}
            </button>
          )}
        </div>

        {noticeCard}
        {heardName && !typing && (
          <>
            <div className="mt-4 flex gap-2.5">
              <button type="button" disabled={busy} className="kk-btn-outline flex-1" onClick={retryName}>
                {o(lang, 'sayAgain')}
              </button>
              <button type="button" disabled={busy} className="kk-btn flex-[1.3]" onClick={() => void confirmName()}>
                {o(lang, 'yesCorrect')}
              </button>
            </div>
            {canListen && <p className="mt-3 text-center text-[13px] text-kk-meta">{o(lang, 'yesNoHint')}</p>}
          </>
        )}
        {canListen && (
          <div className="mt-[18px] flex justify-center">
            <MicButton onTap={micTap} disabled={busy} />
          </div>
        )}
      </Page>
    );
  }

  if (step === 'role') {
    const card = (r: Role) => (
      <button
        key={r}
        type="button"
        disabled={busy}
        onClick={() => void submitRole({ role: r })}
        className="kk-card flex flex-col items-center gap-3 px-3.5 pb-[18px] pt-5 text-center active:bg-kk-surface2 disabled:opacity-60"
      >
        <span className="flex h-24 w-24 items-center justify-center rounded-full bg-kk-surface2">{r === 'driver' ? <AutoIcon /> : <StallIcon />}</span>
        <span className="flex flex-col gap-0.5">
          <span className="text-base font-semibold tracking-[-0.2px]">{o(lang, r === 'driver' ? 'driverTitle' : 'vendorTitle')}</span>
          <span className="text-[13px] text-kk-meta">{o(lang, r === 'driver' ? 'driverSub' : 'vendorSub')}</span>
        </span>
      </button>
    );
    return (
      <Page>
        {header}
        <div className="mt-7">
          <AssistantBubble text={prompt.text || '…'} sub={o(lang, 'roleHint')} />
        </div>
        <div className="mt-6 grid grid-cols-2 gap-3">{(['driver', 'vendor'] as Role[]).map(card)}</div>
        {typing && <div className="mt-4">{typedForm('role', t(lang, 'role'))}</div>}
        <Spacer />
        {noticeCard}
        {canListen && (
          <div className="mt-4 flex flex-col items-center gap-3.5">
            {mic === 'listening' ? (
              listeningLine
            ) : (
              <div className="flex h-6 items-center text-[15px] font-medium text-kk-meta">{mic === 'thinking' ? t(lang, 'thinking') : t(lang, 'tapToSpeak')}</div>
            )}
            <MicButton onTap={micTap} disabled={busy} />
            <p className="text-[13px] text-kk-meta">{o(lang, 'micAutoOn')}</p>
          </div>
        )}
      </Page>
    );
  }

  if (step === 'plate_price') {
    return (
      <Page>
        {header}
        <div className="mt-7">
          <AssistantBubble text={prompt.text || '…'} sub={o(lang, 'plateHint')} />
        </div>
        <div className="kk-card mt-[26px] flex flex-col items-center gap-1.5 px-[18px] py-[26px]">
          {mic === 'listening' ? (
            listeningLine
          ) : (
            <span className="kk-eyebrow">{heardText ? `${o(lang, 'heardLabel')}: “${heardText}”` : t(lang, 'platePrice')}</span>
          )}
          <label className="flex items-baseline font-serif text-[56px] leading-[64px] tracking-[-1px] text-kk-ink">
            ₹
            <input
              value={price || ''}
              onChange={(e) => {
                stopCapture();
                setPrice(Math.min(9999, Number(e.target.value.replace(/\D/g, '')) || 0));
              }}
              inputMode="numeric"
              aria-label={t(lang, 'platePrice')}
              className="w-[3ch] min-w-0 bg-transparent text-center outline-none"
              style={{ width: `${Math.max(2, String(price || '').length)}ch` }}
            />
          </label>
          <span className="text-sm text-kk-meta">{o(lang, 'onePlate')}</span>
        </div>
        <div className="mt-[18px]">
          <div className="mb-2.5 text-sm text-kk-meta">{o(lang, 'orTapChoose')}</div>
          <div className="flex flex-wrap gap-2">
            {PLATE_CHIPS.map((v) => (
              <button
                key={v}
                type="button"
                aria-pressed={v === price}
                onClick={() => {
                  stopCapture();
                  setPrice(v);
                }}
                className={`h-11 min-w-[58px] rounded-full border px-3.5 text-[15px] font-semibold ${
                  v === price ? 'border-kk-strong bg-kk-strong text-kk-on' : 'border-kk-line2 bg-white text-kk-ink'
                }`}
              >
                ₹{v}
              </button>
            ))}
          </div>
        </div>
        <Spacer />
        {noticeCard}
        {canListen && (
          <div className="mt-4 flex justify-center">
            <MicButton onTap={micTap} disabled={busy} size={64} />
          </div>
        )}
        <button type="button" disabled={busy || !price} className="kk-btn mt-4" onClick={() => void savePlate()}>
          {o(lang, 'savePrice', { n: price || '—' })}
        </button>
        <p className="mt-3 text-center text-[13px] leading-[18px] text-kk-meta">{o(lang, 'changeLater')}</p>
      </Page>
    );
  }

  if (step === 'practice') {
    const phrase = practicePhrase(lang, role);
    const entry = practice?.res.entry;
    return (
      <Page>
        <div className="flex items-center justify-between">
          <button type="button" onClick={back} aria-label={o(lang, 'back')} className="-ml-3 flex h-11 w-11 items-center justify-center">
            <BackIcon />
          </button>
          <button type="button" onClick={() => void toDone()} className="flex h-11 items-center text-[15px] font-semibold text-kk-meta">
            {o(lang, 'skip')}
          </button>
        </div>
        <span className="kk-eyebrow mt-3">{o(lang, 'tryOnce')}</span>
        <h1 className="mt-2 font-serif text-[30px] leading-10 tracking-[-0.8px] text-kk-ink">{o(lang, 'tapAndSpeak')}</h1>
        <div className="mt-[18px] rounded-2xl border border-dashed border-kk-line2 bg-white px-[18px] py-5 text-center">
          <div className="font-serif text-[30px] leading-10 text-kk-ink">“{phrase}”</div>
          <div className="mt-1 text-sm text-kk-meta">{o(lang, 'practiceNote')}</div>
        </div>

        {practice && (
          <div className="mt-[22px] flex flex-col gap-3">
            <div className="flex justify-end">
              <div className="rounded-[14px_14px_4px_14px] border border-kk-line bg-kk-surface2 px-3.5 py-2.5 text-[15px] leading-[21px] text-kk-strong">
                {o(lang, 'heardLabel')}: “{practice.heard}”
              </div>
            </div>
            {entry && (
              <div className="flex items-center justify-between rounded-2xl border border-kk-green bg-kk-greenLt px-[18px] py-4">
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-kk-green">
                    <CheckIcon color="#fdfdfd" width={2.6} />
                  </span>
                  <span className="flex flex-col gap-0.5">
                    <span className="text-base font-semibold">
                      {categoryLabel(lang, entry.category)}
                      {entry.payment ? ` · ${entry.payment === 'upi' ? 'UPI' : t(lang, 'cash')}` : ''}
                    </span>
                    <span className="text-[13px] text-kk-greenDk">{o(lang, entry.type === 'expense' ? 'writtenExpense' : 'writtenIncome')}</span>
                  </span>
                </div>
                <span className="font-serif text-[28px] text-kk-greenDk">
                  {entry.type === 'expense' ? '−' : '+'}
                  {rupees(entry.amount)}
                </span>
              </div>
            )}
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                aria-label={o(lang, 'replay')}
                onClick={() => void speak(practice.res.replyText, practice.res.replyAudio)}
                className="flex h-8 w-8 flex-none items-center justify-center rounded-full bg-kk-strong"
              >
                <SpeakerIcon size={14} color="#fdfdfd" />
              </button>
              <span className="text-[15px] leading-[21px] text-kk-strong">“{practice.res.replyText}”</span>
            </div>
          </div>
        )}

        <Spacer />
        {noticeCard}
        {practice && mic !== 'listening' && mic !== 'thinking' ? (
          <>
            <div className="mb-4 mt-4 flex items-start gap-2.5 rounded-xl border border-kk-line bg-white px-3.5 py-3">
              <UndoIcon color="#6b6b64" width={1.8} className="mt-px flex-none" />
              <span className="text-sm leading-5 text-kk-meta">{o(lang, 'undoTip')}</span>
            </div>
            <button type="button" className="kk-btn" onClick={() => void toDone()}>
              {o(lang, 'greatContinue')}
            </button>
            <button
              type="button"
              className="mt-1.5 h-11 text-[15px] font-semibold text-kk-ink"
              onClick={() => {
                stopPlayback();
                setPractice(null);
                if (canListen) void listen('practice');
              }}
            >
              {o(lang, 'tryAgain')}
            </button>
          </>
        ) : canListen && !typing ? (
          <div className="mt-4 flex flex-col items-center gap-3">
            <MicButton onTap={micTap} disabled={busy} size={96} />
            <span className="text-sm text-kk-meta">{mic === 'listening' ? t(lang, 'listening') : mic === 'thinking' ? t(lang, 'thinking') : o(lang, 'pressSpeakStop')}</span>
          </div>
        ) : (
          <div className="mt-4">{typedForm('practice', phrase)}</div>
        )}
      </Page>
    );
  }

  // done
  const name = profile?.name ?? '';
  const examples = [
    { text: o(lang, role === 'vendor' ? 'exIncomeVendor' : 'exIncomeDriver'), sub: o(lang, 'exIncomeSub'), tag: o(lang, 'exIncomeTag'), green: true },
    { text: o(lang, role === 'vendor' ? 'exExpenseVendor' : 'exExpenseDriver'), sub: o(lang, 'exExpenseSub'), tag: o(lang, 'exExpenseTag'), green: false },
    { text: o(lang, 'exSummary'), sub: o(lang, 'exSummarySub'), tag: t(lang, 'summary'), green: false },
  ];
  return (
    <Page pad="pt-11">
      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-kk-greenLt">
        <CheckIcon size={26} color="#0f6e56" width={2.4} />
      </span>
      <h1 className="mt-5 font-serif text-[34px] leading-[44px] tracking-[-1px] text-kk-ink">
        {o(lang, 'doneTitle')}
        {name && (
          <>
            <br />
            <span className="italic text-kk-green">
              {name}
              {DANDA_LANGS.includes(lang) ? '।' : '.'}
            </span>
          </>
        )}
      </h1>
      <p className="mt-2.5 text-base leading-6 text-kk-meta">{o(lang, 'doneBody')}</p>
      <div className="kk-card mt-6 px-[18px] py-2">
        {examples.map((ex, i) => (
          <div key={ex.text} className={`flex items-center justify-between gap-3 py-3.5 ${i < examples.length - 1 ? 'border-b border-kk-line' : ''}`}>
            <span className="flex flex-col gap-0.5">
              <span className="text-base font-semibold tracking-[-0.2px]">“{ex.text}”</span>
              <span className="text-[13px] text-kk-meta">{ex.sub}</span>
            </span>
            <span
              className={`flex h-7 flex-none items-center rounded-full px-2.5 text-[13px] font-medium ${
                ex.green ? 'bg-kk-greenLt text-kk-greenDk' : 'border border-kk-line bg-kk-surface2 text-kk-strong'
              }`}
            >
              {ex.tag}
            </span>
          </div>
        ))}
      </div>
      <Spacer />
      {noticeCard}
      <button type="button" disabled={busy} className="kk-btn mt-4" onClick={() => void finish(false)}>
        <MicIcon color="#fdfdfd" />
        {o(lang, 'startHisaab')}
      </button>
      <button type="button" disabled={busy} className="kk-btn-outline mt-2.5" onClick={() => void finish(true)}>
        {o(lang, 'seeDemo')}
      </button>
      <p className="mt-2.5 text-center text-[13px] leading-[18px] text-kk-meta">{o(lang, 'demoNote')}</p>
    </Page>
  );
}
