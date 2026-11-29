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
    <header className="flex h-[64px] shrink-0 items-center gap-6 border-b border-gray-200 bg-white px-6">
      <div className="flex min-w-0 flex-1 items-center gap-3" data-tour="progress">
        <div className="w-full max-w-[520px]">
          <div className="h-[6px] w-full overflow-hidden rounded-full bg-gray-200">
            <div className="h-full rounded-full bg-cr-teal transition-[width] duration-700" style={{ width: `${progress}%` }} />
          </div>
          <div className="mt-1 text-[12px] text-cr-muted">Progress {progress}%</div>
        </div>
        <button
          onClick={onRefresh}
          className="mb-4 rounded-full p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
          title="Refresh"
          aria-label="Refresh"
          type="button"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={refreshing ? "animate-spin" : ""}>
            <path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7" />
          </svg>
        </button>
      </div>

      <div data-tour="timer" className={`text-[14px] tabular-nums ${urgent ? "font-semibold text-red-600" : "text-cr-ink"}`}>
        <span className="text-cr-muted">{timeLabel} </span>
        <span className="font-semibold">{timeText}</span>
      </div>

      <button
        data-tour="submit"
        onClick={onSubmit}
        disabled={submitDisabled}
        className="rounded-full bg-cr-green px-6 py-2 text-[14px] font-semibold text-white shadow-sm hover:brightness-110 disabled:opacity-50"
        type="button"
      >
        Submit
      </button>
    </header>
  );
}
