import { useEffect } from 'react';
import { api } from './api';
import { BottomNav } from './components/BottomNav';
import { Header } from './components/Header';
import { Keypad } from './components/Keypad';
import { useStore } from './store';
import { Home } from './screens/Home';
import { Onboarding } from './screens/Onboarding';
import { Settings } from './screens/Settings';
import { Summary } from './screens/Summary';
import { flushOfflineQueue, loadPendingCards, warmupVoice } from './voice/controller';
import type { Profile } from './types';

const PROFILE_KEY = 'kk.profile';

function cachedProfile(): Profile | null {
  try {
    return JSON.parse(localStorage.getItem(PROFILE_KEY) ?? 'null') as Profile | null;
  } catch {
    return null;
  }
}

export default function App() {
  const booted = useStore((s) => s.booted);
  const onboarding = useStore((s) => s.onboarding);
  const profile = useStore((s) => s.profile);
  const screen = useStore((s) => s.screen);
  const set = useStore((s) => s.set);

  useEffect(() => {
    let alive = true;
    (async () => {
      const st = useStore.getState();
      await st.refreshConfig();
      let p: Profile | null = null;
      let dataReset: Profile['lang'] | null = null;
      try {
        p = await api.getProfile();
        const old = p ? null : cachedProfile();
        if (old?.role) dataReset = old.lang;
      } catch {
        p = cachedProfile();
      }
      if (!alive) return;
      set({ profile: p, onboarding: !p?.role, booted: true, dataReset });
      await loadPendingCards();
      if (p?.role) await st.refreshEntries();
      warmupVoice();
      void flushOfflineQueue();
    })();

    const onOnline = () => {
      set({ online: true });
      void flushOfflineQueue();
    };
    const onOffline = () => set({ online: false });
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      alive = false;
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [set]);

  useEffect(() => {
    document.documentElement.lang = profile?.lang ?? 'hi';
    if (!booted) return;
    if (profile) localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
    else localStorage.removeItem(PROFILE_KEY);
  }, [profile, booted]);

  if (!booted) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-kk-bg">
        <div className="h-10 w-10 animate-spin rounded-full border-[3px] border-kk-line2 border-t-kk-strong" aria-label="Loading" />
      </div>
    );
  }

  if (onboarding || !profile?.role) return <Onboarding />;

  return (
    <div className="mx-auto min-h-[100dvh] max-w-[440px] bg-kk-bg text-kk-strong">
      <Header />
      <main>
        {screen === 'home' && <Home />}
        {screen === 'summary' && <Summary />}
        {screen === 'settings' && <Settings />}
      </main>
      <BottomNav />
      <Keypad />
    </div>
  );
}
