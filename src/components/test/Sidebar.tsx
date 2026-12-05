"use client";
import { Logo } from "@/components/Logo";
import { ExhibitBody } from "@/components/exhibits/ExhibitView";
import type { Exhibit } from "@/lib/types";

export function Sidebar({
  exhibits,
  onOpenExhibit,
  onSupport,
}: {
  exhibits: Exhibit[];
  onOpenExhibit: (id: string) => void;
  onSupport: () => void;
}) {
  return (
    <aside data-tour="sidebar" className="flex w-full shrink-0 flex-row items-center md:w-[184px] md:flex-col md:items-stretch bg-surface-dark text-on-dark">
      <div className="shrink-0 px-3 py-2 md:px-4 md:pb-4 md:pt-5">
        <Logo dark />
      </div>

      <div className="cr-scroll min-w-0 flex-1 overflow-auto px-3 md:mt-2" data-tour="exhibits">
        <div className="mb-2 hidden md:block text-[11px] font-semibold uppercase tracking-wider text-muted">Exhibits</div>
        {exhibits.length === 0 && <p className="hidden md:block text-[11.5px] leading-snug text-muted">Exhibits shared during the case will appear here.</p>}
        <div className="flex gap-2 py-1 md:block md:space-y-2.5 md:py-0">
          {exhibits.map((ex, i) => (
            <button
              key={ex.id}
              onClick={() => onOpenExhibit(ex.id)}
              className="group block w-24 shrink-0 md:w-full overflow-hidden rounded-md bg-surface-dark-2 text-left ring-1 ring-on-dark/10 hover:ring-primary"
              type="button"
              title={ex.title}
            >
              <div className="pointer-events-none relative hidden h-[78px] overflow-hidden bg-surface-dark md:block">
                <div className="absolute left-0 top-0 w-[560px] origin-top-left scale-[0.285] p-2 text-on-dark">
                  <ExhibitBody exhibit={ex} />
                </div>
              </div>
              <div className="flex min-h-10 items-center truncate px-2 py-1.5 md:min-h-0 text-[11px] text-on-dark/70 group-hover:text-on-dark">Exhibit {i + 1}</div>
            </button>
          ))}
        </div>
      </div>

      <div className="shrink-0 p-1 md:border-t md:border-on-dark/10 md:p-3">
        <button onClick={onSupport} className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-[13px] text-on-dark/70 hover:bg-on-dark/5 hover:text-on-dark" type="button">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="9" />
            <path d="M9.5 9a2.5 2.5 0 0 1 4.9.7c0 1.7-2.4 2.1-2.4 3.6M12 17h.01" />
          </svg>
          Support
        </button>
      </div>
    </aside>
  );
}
