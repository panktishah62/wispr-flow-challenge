import type { ReactNode } from 'react';

type IconProps = { size?: number; color?: string; width?: number; className?: string };

function Svg({ size = 18, color = '#2c2c2a', width = 2, className, children }: IconProps & { children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={width}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      {children}
    </svg>
  );
}

export const MicIcon = (p: IconProps) => (
  <Svg {...p}>
    <rect x="9" y="3" width="6" height="11" rx="3" />
    <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
  </Svg>
);
export const MicOffIcon = (p: IconProps) => (
  <Svg {...p}>
    <rect x="9" y="3" width="6" height="11" rx="3" />
    <path d="M5 11a7 7 0 0 0 14 0M12 18v3M4 4l16 16" />
  </Svg>
);
export const SpeakerIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4 9v6h4l5 4V5L8 9H4z" />
    <path d="M16.5 8.5a5 5 0 0 1 0 7" />
  </Svg>
);
export const NoiseIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4 9v6h4l5 4V5L8 9H4z" />
    <path d="M17 9l4 6M21 9l-4 6" />
  </Svg>
);
export const BackIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M15 5l-7 7 7 7" />
  </Svg>
);
export const CheckIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M5 12.5l4.5 4.5L19 7" />
  </Svg>
);
export const UndoIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M9 14L4 9l5-5" />
    <path d="M4 9h10a6 6 0 0 1 0 12h-3" />
  </Svg>
);
export const SearchIcon = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="11" cy="11" r="7" />
    <path d="M20 20l-4-4" />
  </Svg>
);
export const EditIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4 20h4L19 9l-4-4L4 16v4z" />
  </Svg>
);
export const PersonIcon = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" />
  </Svg>
);
export const InfoIcon = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 8v5M12 16h.01" />
  </Svg>
);
export const HomeIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4 11l8-7 8 7v9a1 1 0 0 1-1 1h-5v-6h-4v6H5a1 1 0 0 1-1-1z" />
  </Svg>
);
export const ChartIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
  </Svg>
);
export const GearIcon = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
  </Svg>
);
export const ShareIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7M16 6l-4-4-4 4M12 2v13" />
  </Svg>
);
export const KeypadIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M6 5h.01M12 5h.01M18 5h.01M6 11h.01M12 11h.01M18 11h.01M6 17h.01M12 17h.01M18 17h.01" strokeWidth={3.2} />
  </Svg>
);

export function AutoIcon() {
  return (
    <svg width="64" height="64" viewBox="0 0 64 64" fill="none" stroke="#2c2c2a" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M10 42V26c0-6 5-12 13-12h14c6 0 9 3 11 8l5 12v8" />
      <path d="M10 26h18v16" />
      <path d="M38 14v28" />
      <path d="M10 42h44" />
      <circle cx="18" cy="46" r="5" fill="#f7f5f0" />
      <circle cx="46" cy="46" r="5" fill="#f7f5f0" />
    </svg>
  );
}

export function StallIcon() {
  return (
    <svg width="64" height="64" viewBox="0 0 64 64" fill="none" stroke="#2c2c2a" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M8 22l6-10h36l6 10z" />
      <path d="M8 22c0 3 2.5 5 6 5s6-2 6-5c0 3 2.5 5 6 5s6-2 6-5c0 3 2.5 5 6 5s6-2 6-5c0 3 2.5 5 6 5s6-2 6-5" />
      <path d="M13 27v13M51 27v13" />
      <path d="M9 40h46v6H9z" />
      <circle cx="18" cy="51" r="4" fill="#f7f5f0" />
      <circle cx="46" cy="51" r="4" fill="#f7f5f0" />
    </svg>
  );
}

/** Animated voice bars; heights are the resting shape from the design. */
export function Bars({ heights, width = 3, gap = 3, color = '#1d9e75', animate = true }: { heights: number[]; width?: number; gap?: number; color?: string; animate?: boolean }) {
  return (
    <div className="flex items-center" style={{ gap }} aria-hidden="true">
      {heights.map((h, i) => (
        <span
          key={i}
          className={animate ? 'animate-wave' : undefined}
          style={{ width, height: h, borderRadius: width > 3 ? 3 : 2, background: color, animationDelay: `${i * 0.11}s` }}
        />
      ))}
    </div>
  );
}

/** Back chevron plus the 5-step progress bar used across onboarding. */
export function StepHeader({ step, onBack, backLabel }: { step: number; onBack: () => void; backLabel: string }) {
  return (
    <div className="flex items-center gap-3">
      <button type="button" onClick={onBack} aria-label={backLabel} className="-ml-3 flex h-11 w-11 items-center justify-center">
        <BackIcon />
      </button>
      <div className="flex flex-1 gap-1.5" role="progressbar" aria-valuemin={1} aria-valuemax={5} aria-valuenow={step}>
        {[1, 2, 3, 4, 5].map((i) => (
          <span key={i} className={`h-1 flex-1 rounded-sm ${i <= step ? 'bg-kk-green' : 'bg-kk-line2'}`} />
        ))}
      </div>
    </div>
  );
}

/** The app "speaking" to the user: black mic avatar and a serif speech bubble. */
export function AssistantBubble({ text, sub, children }: { text: string; sub?: string; children?: ReactNode }) {
  return (
    <div className="flex items-start gap-2.5">
      <span className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-kk-strong">
        <MicIcon size={16} color="#fdfdfd" />
      </span>
      <div className="flex min-w-0 flex-col items-start gap-2">
        <div className="rounded-[4px_14px_14px_14px] border border-kk-line bg-kk-bubble px-4 py-3" aria-live="polite">
          <div className="font-serif text-2xl leading-8 text-kk-ink">{text}</div>
          {sub && <div className="mt-1 text-sm leading-5 text-kk-meta">{sub}</div>}
        </div>
        {children}
      </div>
    </div>
  );
}

export function ReplayChip({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex h-8 items-center gap-1.5 rounded-full border border-kk-line2 bg-white px-3 text-[13px] text-kk-meta"
    >
      <SpeakerIcon size={14} />
      {label}
    </button>
  );
}

/** Error/recovery card from the "When something goes wrong" design. */
export function NoticeCard({
  tone,
  text,
  actions,
}: {
  tone: 'noise' | 'none' | 'blocked';
  text: string;
  actions?: ReactNode;
}) {
  const icon =
    tone === 'blocked' ? (
      <span className="flex h-9 w-9 flex-none items-center justify-center rounded-lg bg-kk-redLt">
        <MicOffIcon color="#d94545" />
      </span>
    ) : tone === 'noise' ? (
      <span className="flex h-9 w-9 flex-none items-center justify-center rounded-lg bg-kk-amberLt">
        <NoiseIcon color="#c9880b" />
      </span>
    ) : (
      <span className="flex h-9 w-9 flex-none items-center justify-center rounded-lg border border-kk-line bg-kk-surface2">
        <InfoIcon />
      </span>
    );
  return (
    <div className="flex gap-3 rounded-2xl border border-kk-line bg-white px-[18px] py-4" role="alert">
      {icon}
      <div className="flex flex-1 flex-col gap-2">
        <span className="text-sm leading-5 text-kk-meta">{text}</span>
        {actions && <div className="flex gap-2">{actions}</div>}
      </div>
    </div>
  );
}
