export function Logo({ dark = false, className = "" }: { dark?: boolean; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 select-none ${className}`}>
      <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden>
        <rect x="1" y="1" width="22" height="22" rx="6" fill={dark ? "var(--surface-dark-2)" : "var(--ink)"} />
        <path d="M7 15.5l3.2-3.2 2.4 2.4L17 10.3" stroke="var(--canvas)" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="17" cy="10.3" r="1.6" fill="var(--canvas)" />
      </svg>
      <span className={`text-[17px] font-semibold tracking-tight ${dark ? "text-on-dark" : "text-ink"}`}>
        Case<span>Runner</span>
      </span>
    </span>
  );
}
