import type { ComponentType } from 'react';
import { t } from '../i18n/ui-strings';
import { useStore, type Screen } from '../store';
import { ChartIcon, GearIcon, MicIcon } from './ui';

const TABS: Array<{ id: Screen; Icon: ComponentType<{ size?: number; color?: string; width?: number }>; key: 'home' | 'summary' | 'settings' }> = [
  { id: 'home', Icon: MicIcon, key: 'home' },
  { id: 'summary', Icon: ChartIcon, key: 'summary' },
  { id: 'settings', Icon: GearIcon, key: 'settings' },
];

export function BottomNav() {
  const screen = useStore((s) => s.screen);
  const lang = useStore((s) => s.profile?.lang ?? 'hi');
  const set = useStore((s) => s.set);
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-kk-line bg-white pb-[env(safe-area-inset-bottom)]">
      <ul className="mx-auto flex max-w-[440px]">
        {TABS.map(({ id, Icon, key }) => {
          const active = screen === id;
          return (
            <li key={id} className="flex-1">
              <button
                type="button"
                onClick={() => set({ screen: id })}
                aria-current={active ? 'page' : undefined}
                className={`flex min-h-[60px] w-full flex-col items-center justify-center gap-1 text-[13px] font-semibold ${active ? 'text-kk-strong' : 'text-kk-ink4'}`}
              >
                <Icon size={20} color={active ? '#1a1a1a' : '#8a887e'} width={1.9} />
                <span>{t(lang, key)}</span>
                <span className={`h-[3px] w-5 rounded-full ${active ? 'bg-kk-green' : 'bg-transparent'}`} />
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
