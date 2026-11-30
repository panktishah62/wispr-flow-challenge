import { create } from 'zustand';
import { api } from './api';
import type { Entry, Lang, Profile, ProviderConfig, Totals, VoiceUi } from './types';

export type Screen = 'home' | 'summary' | 'settings';
export type MicState = 'idle' | 'listening' | 'thinking' | 'speaking';

export interface PendingCard {
  id: string;
  clientTs: string;
}

interface State {
  booted: boolean;
  onboarding: boolean;
  profile: Profile | null;
  config: ProviderConfig | null;
  screen: Screen;
  today: Totals;
  entries: Entry[];
  pendingCards: PendingCard[];
  caption: string;
  heard: string;
  ui: VoiceUi;
  mic: MicState;
  keypadOpen: boolean;
  lastStt: string | null;
  lastNlu: string | null;
  undoable: { id: string; until: number } | null;
  share: { file: File; text: string } | null;
  online: boolean;
  /** Language of a profile the server no longer has (free host wiped its disk); onboarding explains the reset. */
  dataReset: Lang | null;

  set: (patch: Partial<State>) => void;
  lang: () => Lang;
  refreshEntries: () => Promise<void>;
  refreshConfig: () => Promise<void>;
}

const EMPTY_TOTALS: Totals = { income: 0, expense: 0, profit: 0 };

function totalsOf(entries: Entry[]): Totals {
  let income = 0;
  let expense = 0;
  for (const e of entries) {
    if (e.type === 'income') income += e.amount;
    else if (e.type === 'expense') expense += e.amount;
  }
  return { income, expense, profit: income - expense };
}

export const useStore = create<State>((set, get) => ({
  booted: false,
  onboarding: false,
  profile: null,
  config: null,
  screen: 'home',
  today: EMPTY_TOTALS,
  entries: [],
  pendingCards: [],
  caption: '',
  heard: '',
  ui: { pending: 'none' },
  mic: 'idle',
  keypadOpen: false,
  lastStt: null,
  lastNlu: null,
  undoable: null,
  share: null,
  online: typeof navigator === 'undefined' ? true : navigator.onLine,
  dataReset: null,

  set: (patch) => set(patch),
  lang: () => get().profile?.lang ?? 'hi',
  refreshEntries: async () => {
    try {
      const entries = await api.entries();
      set({ entries, today: totalsOf(entries) });
    } catch {
      /* offline: keep what we have */
    }
  },
  refreshConfig: async () => {
    try {
      set({ config: await api.config() });
    } catch {
      /* keep previous */
    }
  },
}));
