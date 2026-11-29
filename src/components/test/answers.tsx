"use client";
import { useRef, useState } from "react";
import type { Response } from "@/lib/types";

type Submit = (r: Response) => void;

/**
 * Deterministic display order for options (seeded by attempt + question), so the authored order
 * doesn't give answers away. Never returns the identity order for n > 1. Responses keep original indexes.
 */
export function displayOrder(n: number, seed: string): number[] {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  const rand = () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
  const a = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  if (n > 1 && a.every((v, i) => v === i)) a.push(a.shift()!);
  return a;
}

const pill =
  "rounded-full border px-4 py-2 text-left text-[13.5px] leading-snug transition disabled:cursor-not-allowed disabled:opacity-60";
const pillIdle = "border-cr-blue bg-white text-cr-blue hover:bg-cr-blue hover:text-white";
const pillOn = "border-cr-blue bg-cr-blue text-white";
const confirmBtn =
  "rounded-full bg-cr-blue px-5 py-2 text-[13.5px] font-semibold text-white hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40";

export function McqAnswer({ options, onSubmit, busy, seed }: { options: string[]; onSubmit: Submit; busy: boolean; seed: string }) {
  const order = displayOrder(options.length, seed);
  return (
    <div className="flex flex-col items-end gap-2">
      {order.map((i) => (
        <button key={i} disabled={busy} onClick={() => onSubmit({ type: "mcq", choice: i })} className={`${pill} ${pillIdle}`} type="button">
          {options[i]}
        </button>
      ))}
    </div>
  );
}

export function MultiAnswer({
  options,
  selectCount,
  onSubmit,
  busy,
  seed,
}: {
  options: string[];
  selectCount: number;
  onSubmit: Submit;
  busy: boolean;
  seed: string;
}) {
  const order = displayOrder(options.length, seed);
  const [sel, setSel] = useState<number[]>([]);
  const toggle = (i: number) =>
    setSel((s) => (s.includes(i) ? s.filter((x) => x !== i) : s.length < selectCount ? [...s, i] : s));
  return (
    <div className="flex flex-col items-end gap-2">
      <div className="text-[12px] text-cr-muted">
        Selected {sel.length} of {selectCount}
      </div>
      {order.map((i) => (
        <button
          key={i}
          disabled={busy || (!sel.includes(i) && sel.length >= selectCount)}
          onClick={() => toggle(i)}
          className={`${pill} ${sel.includes(i) ? pillOn : pillIdle} inline-flex items-center gap-2`}
          type="button"
        >
          <span className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border ${sel.includes(i) ? "border-white bg-white text-cr-blue" : "border-current"}`}>
            {sel.includes(i) && "✓"}
          </span>
          {options[i]}
        </button>
      ))}
      <button
        disabled={busy || sel.length !== selectCount}
        onClick={() => onSubmit({ type: "multi", choices: [...sel].sort((a, b) => a - b) })}
        className={`${confirmBtn} mt-1`}
        type="button"
      >
        Confirm
      </button>
    </div>
  );
}

/**
 * Drag-to-reorder list using pointer events (mouse, pen and touch), with arrow-button fallback.
 * `items` are option indexes.
 */
function SortableList({ items, options, onChange, disabled }: { items: number[]; options: string[]; onChange: (v: number[]) => void; disabled: boolean }) {
  const [drag, setDrag] = useState<number | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const listRef = useRef<HTMLOListElement>(null);
  const move = (from: number, to: number) => {
    if (to < 0 || to >= items.length || from === to) return;
    const next = [...items];
    const [x] = next.splice(from, 1);
    next.splice(to, 0, x);
    onChange(next);
  };
  /** Index of the slot under the pointer, from row midpoints */
  const slotAt = (y: number) => {
    const rows = Array.from(listRef.current?.children ?? []) as HTMLElement[];
    const i = rows.findIndex((r) => {
      const b = r.getBoundingClientRect();
      return y < b.top + b.height / 2;
    });
    return i === -1 ? rows.length - 1 : i;
  };
  return (
    <ol ref={listRef} className="w-full max-w-[560px] touch-none select-none space-y-1.5">
      {items.map((opt, pos) => (
        <li
          key={opt}
          onPointerDown={(e) => {
            if (disabled || (e.target as HTMLElement).closest("button")) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            setDrag(pos);
            setOver(pos);
          }}
          onPointerMove={(e) => drag !== null && setOver(slotAt(e.clientY))}
          onPointerUp={(e) => {
            if (drag !== null) move(drag, slotAt(e.clientY));
            setDrag(null);
            setOver(null);
          }}
          onPointerCancel={() => {
            setDrag(null);
            setOver(null);
          }}
          className={`flex cursor-grab items-center gap-3 rounded-lg border bg-white px-3 py-2 text-[13.5px] shadow-sm active:cursor-grabbing ${
            over === pos && drag !== pos ? "border-cr-blue ring-2 ring-cr-blue/30" : "border-gray-300"
          } ${drag === pos ? "opacity-50" : ""}`}
        >
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-cr-blue text-[12px] font-semibold text-white">{pos + 1}</span>
          <svg width="12" height="16" viewBox="0 0 12 16" className="shrink-0 text-gray-400" aria-hidden>
            {[3, 8, 13].map((y) => (
              <g key={y}>
                <circle cx="3" cy={y} r="1.4" fill="currentColor" />
                <circle cx="9" cy={y} r="1.4" fill="currentColor" />
              </g>
            ))}
          </svg>
          <span className="flex-1">{options[opt]}</span>
          <span className="flex shrink-0 flex-col">
            <button type="button" disabled={disabled || pos === 0} onClick={() => move(pos, pos - 1)} className="px-1 text-[10px] leading-none text-gray-500 hover:text-cr-blue disabled:opacity-30" aria-label="Move up">
              ▲
            </button>
            <button type="button" disabled={disabled || pos === items.length - 1} onClick={() => move(pos, pos + 1)} className="px-1 text-[10px] leading-none text-gray-500 hover:text-cr-blue disabled:opacity-30" aria-label="Move down">
              ▼
            </button>
          </span>
        </li>
      ))}
    </ol>
  );
}

export function RankAnswer({ options, onSubmit, busy, seed }: { options: string[]; onSubmit: Submit; busy: boolean; seed: string }) {
  const [order, setOrder] = useState(() => displayOrder(options.length, seed));
  return (
    <div className="flex w-full flex-col items-start gap-2">
      <div className="text-[12px] text-cr-muted">Drag the items (or use the arrows) into order, then confirm.</div>
      <SortableList items={order} options={options} onChange={setOrder} disabled={busy} />
      <button disabled={busy} onClick={() => onSubmit({ type: "rank", order })} className={`${confirmBtn} mt-1`} type="button">
        Confirm
      </button>
    </div>
  );
}

export function SelectRankAnswer({
  options,
  selectCount,
  onSubmit,
  busy,
  seed,
}: {
  options: string[];
  selectCount: number;
  onSubmit: Submit;
  busy: boolean;
  seed: string;
}) {
  const order = displayOrder(options.length, seed);
  const [picked, setPicked] = useState<number[]>([]);
  const [stage, setStage] = useState<"select" | "rank">("select");
  if (stage === "rank")
    return (
      <div className="flex w-full flex-col items-start gap-2">
        <div className="text-[12px] text-cr-muted">Step 2 of 2 — rank your {selectCount} selections (1 = most important).</div>
        <SortableList items={picked} options={options} onChange={setPicked} disabled={busy} />
        <div className="mt-1 flex gap-2">
          <button disabled={busy} onClick={() => setStage("select")} className="rounded-full px-4 py-2 text-[13px] font-medium text-cr-blue hover:bg-blue-50" type="button">
            Back to selection
          </button>
          <button disabled={busy} onClick={() => onSubmit({ type: "select_rank", order: picked })} className={confirmBtn} type="button">
            Confirm
          </button>
        </div>
      </div>
    );
  return (
    <div className="flex flex-col items-start gap-2">
      <div className="text-[12px] text-cr-muted">
        Step 1 of 2 — select {selectCount} ({picked.length} selected)
      </div>
      {order.map((i) => (
        <button
          key={i}
          disabled={busy || (!picked.includes(i) && picked.length >= selectCount)}
          onClick={() => setPicked((p) => (p.includes(i) ? p.filter((x) => x !== i) : [...p, i]))}
          className={`${pill} ${picked.includes(i) ? pillOn : pillIdle}`}
          type="button"
        >
          {options[i]}
        </button>
      ))}
      <button disabled={busy || picked.length !== selectCount} onClick={() => setStage("rank")} className={`${confirmBtn} mt-1`} type="button">
        Next: rank them
      </button>
    </div>
  );
}
