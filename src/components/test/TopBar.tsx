"use client";

export function TopBar({
  progress,
  timeLabel,
  timeText,
  urgent,
  onRefresh,
  onSubmit,
  submitDisabled,
  refreshing,
}: {
  progress: number;
  timeLabel: string;
  timeText: string;
  urgent: boolean;
  onRefresh: () => void;
  onSubmit: () => void;
  submitDisabled: boolean;
  refreshing: boolean;
}) {
  return (
    <header className="flex min-h-16 shrink-0 flex-wrap items-center gap-x-6 gap-y-1 py-1 border-b border-line bg-card px-3 md:px-6">
      <div className="flex min-w-0 flex-1 items-center gap-3" data-tour="progress">
        <div className="w-full max-w-[520px]">
          <div className="h-[6px] w-full overflow-hidden rounded-full bg-line">
            <div className="h-full rounded-full bg-ink transition-[width] duration-700" style={{ width: `${progress}%` }} />
          </div>
          <div className="mt-1 text-[12px] text-muted">Progress {progress}%</div>
        </div>
        <button
          onClick={onRefresh}
          className="mb-4 rounded-full p-1 text-muted hover:bg-canvas hover:text-muted"
          title="Refresh"
          aria-label="Refresh"
          type="button"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={refreshing ? "animate-spin" : ""}>
            <path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7" />
          </svg>
        </button>
      </div>

      <div data-tour="timer" className={`rounded-lg px-3 py-1.5 text-[14px] tabular-nums text-on-dark ${urgent ? "bg-primary font-semibold" : "bg-surface-dark"}`}>
        <span className="opacity-70">{timeLabel} </span>
        <span className="font-semibold">{timeText}</span>
      </div>

      <button
        data-tour="submit"
        onClick={onSubmit}
        disabled={submitDisabled}
        className="rounded-lg bg-primary px-6 py-2 text-[14px] font-semibold text-on-dark hover:bg-primary-active disabled:opacity-50"
        type="button"
      >
        Submit
      </button>
    </header>
  );
}
