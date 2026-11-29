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
    <aside data-tour="sidebar" className="flex w-[184px] shrink-0 flex-col bg-cr-sidebar text-white">
      <div className="px-4 pb-4 pt-5">
        <Logo dark />
      </div>

      <div className="cr-scroll mt-2 flex-1 overflow-y-auto px-3" data-tour="exhibits">
        <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-gray-400">Exhibits</div>
        {exhibits.length === 0 && <p className="text-[11.5px] leading-snug text-gray-500">Exhibits shared during the case will appear here.</p>}
        <div className="space-y-2.5">
          {exhibits.map((ex, i) => (
            <button
              key={ex.id}
              onClick={() => onOpenExhibit(ex.id)}
              className="group block w-full overflow-hidden rounded-md bg-cr-sidebar-2 text-left ring-1 ring-white/10 hover:ring-cr-teal"
              type="button"
              title={ex.title}
            >
              <div className="pointer-events-none relative h-[78px] overflow-hidden bg-white">
                <div className="absolute left-0 top-0 w-[560px] origin-top-left scale-[0.285] p-2 text-cr-ink">
                  <ExhibitBody exhibit={ex} />
                </div>
              </div>
              <div className="truncate px-2 py-1.5 text-[11px] text-gray-200 group-hover:text-white">Exhibit {i + 1}</div>
            </button>
          ))}
        </div>
      </div>

      <div className="border-t border-white/10 p-3">
        <button onClick={onSupport} className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-[13px] text-gray-300 hover:bg-white/5 hover:text-white" type="button">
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
