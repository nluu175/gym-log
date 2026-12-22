// Small pieces shared by the screens: icons, steppers, the tab bar.

type IconProps = { className?: string };
const svg = (path: React.ReactNode, sw = 2) =>
  function Icon({ className = "h-5 w-5" }: IconProps) {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
        {path}
      </svg>
    );
  };

export const PlusIcon = svg(<path d="M12 5v14M5 12h14" />, 2.3);
export const BackIcon = svg(<path d="m15 6-6 6 6 6" />);
export const NextIcon = svg(<path d="m9 6 6 6-6 6" />);
export const DownIcon = svg(<path d="m6 9 6 6 6-6" />, 2.2);
export const CloseIcon = svg(<path d="M6 6l12 12M18 6 6 18" />);
export const CheckIcon = svg(<path d="m5 12 5 5 9-10" />, 3);
export const EditIcon = svg(<path d="M4 20h4L18.5 9.5a2.1 2.1 0 0 0-4-4L4 16v4z" />);
export const SearchIcon = svg(
  <>
    <circle cx="11" cy="11" r="6.5" />
    <path d="m20 20-4.2-4.2" />
  </>,
);
export const CalendarIcon = svg(
  <>
    <rect x="3.5" y="5" width="17" height="15" rx="2.5" />
    <path d="M3.5 10h17M8 3v4M16 3v4" />
  </>,
);
export const ListIcon = svg(<path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01" />);
export const GripIcon = function GripIcon({ className = "h-5 w-5" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
      {[6, 12, 18].map((y) => (
        <g key={y}>
          <circle cx="9" cy={y} r="1.6" />
          <circle cx="15" cy={y} r="1.6" />
        </g>
      ))}
    </svg>
  );
};
export const DumbbellIcon = svg(<path d="M6.5 6.5v11M17.5 6.5v11M3 9.5v5M21 9.5v5M6.5 12h11" />);

/** − [ value ] + */
export function Stepper({
  value,
  onChange,
  step,
  unit,
  label,
  decimal = false,
}: {
  value: number | null;
  onChange: (v: number | null) => void;
  step: number;
  unit?: string;
  label: string;
  decimal?: boolean;
}) {
  const n = value ?? 0;
  return (
    <div className="flex items-center gap-2.5">
      <button
        type="button"
        onClick={() => onChange(Math.max(0, n - step))}
        aria-label={`Less ${label}`}
        className="h-12 w-12 shrink-0 rounded-full bg-zinc-800 text-2xl text-zinc-100 active:bg-zinc-700"
      >
        −
      </button>
      <label className="flex h-13 flex-1 items-baseline justify-center gap-1 rounded-2xl bg-zinc-950 pt-2">
        <input
          type="number"
          inputMode={decimal ? "decimal" : "numeric"}
          value={value ?? ""}
          onChange={(e) => onChange(e.target.value === "" ? null : Math.max(0, Number(e.target.value) || 0))}
          className="w-20 bg-transparent text-center text-3xl font-semibold tabular-nums outline-none"
          aria-label={unit ? `${label} in ${unit}` : label}
        />
        {unit && <span className="text-zinc-400">{unit}</span>}
      </label>
      <button
        type="button"
        onClick={() => onChange(n + step)}
        aria-label={`More ${label}`}
        className="h-12 w-12 shrink-0 rounded-full bg-zinc-800 text-2xl text-zinc-100 active:bg-zinc-700"
      >
        +
      </button>
    </div>
  );
}

type Tab = "today" | "history" | "exercises";

export function TabBar({ current }: { current: Tab }) {
  const tab = (id: Tab, href: string, label: string, Icon: (p: IconProps) => React.ReactNode) => (
    <a
      href={href}
      aria-current={current === id ? "page" : undefined}
      className={`flex min-h-11 flex-col items-center justify-center gap-1 text-xs font-medium ${current === id ? "text-lime-300" : "text-zinc-400"}`}
    >
      <Icon className="h-5.5 w-5.5" />
      {label}
    </a>
  );
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-10 grid grid-cols-3 border-t border-zinc-800 bg-zinc-950/95 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur"
    >
      {tab("today", "#", "Today", DumbbellIcon)}
      {tab("history", "#history", "History", CalendarIcon)}
      {tab("exercises", "#exercises", "Exercises", ListIcon)}
    </nav>
  );
}

export function ErrorToast({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="fixed inset-x-4 bottom-24 z-40 mx-auto max-w-md rounded-xl bg-red-950 px-4 py-3 text-sm text-red-200">
      {message}
    </p>
  );
}

/** Full-height layer over the current screen (add exercise, edit set). */
export function Sheet({ children, onClose, label }: { children: React.ReactNode; onClose: () => void; label: string }) {
  return (
    <div className="fixed inset-0 z-30 flex flex-col justify-end" role="dialog" aria-modal="true" aria-label={label}>
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0 bg-black/60" />
      <div className="relative mx-auto max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-[28px] bg-zinc-900 px-5 pt-2.5 pb-[max(2rem,env(safe-area-inset-bottom))]">
        <span aria-hidden className="mx-auto mb-4 block h-1.5 w-10 rounded-full bg-zinc-700" />
        {children}
      </div>
    </div>
  );
}
