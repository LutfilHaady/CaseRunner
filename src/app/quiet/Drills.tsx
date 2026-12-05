"use client";
import { useState } from "react";
import { ExhibitCard } from "@/components/exhibits/ExhibitView";
import { mmss, useNow } from "@/components/live/clock";
import type { Exhibit } from "@/lib/types";

export type DrillItem = { id: string; title: string; prompt: string; exhibit?: Exhibit; ideal: string[] };

/** Timed silent drill: look, think on paper, type, then compare with the model and mark yourself. */
export function Drill({ items, seconds, ask, intro }: { items: DrillItem[]; seconds: number; ask: string; intro: string }) {
  const [item, setItem] = useState<DrillItem | null>(null);
  const [startedAt, setStartedAt] = useState(0);
  const [text, setText] = useState("");
  const [revealedAfter, setRevealedAfter] = useState<number | null>(null);
  const [marks, setMarks] = useState<string[]>([]);
  const [marked, setMarked] = useState(false);
  const [queue, setQueue] = useState<DrillItem[]>([]);
  const now = useNow();
  const elapsed = revealedAfter ?? (now - startedAt) / 1000;

  function next() {
    // Go through every item once before repeating
    const pool = queue.length ? queue : [...items].sort(() => Math.random() - 0.5);
    setItem(pool[0]);
    setQueue(pool.slice(1));
    setStartedAt(Date.now());
    setText("");
    setRevealedAfter(null);
    setMarked(false);
  }

  if (!item)
    return (
      <div className="panel">
        <p className="text-sm">{intro}</p>
        <button type="button" className="btn-primary mt-3" onClick={next}>Start</button>
      </div>
    );

  return (
    <div className="space-y-3">
      <div className="panel">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-semibold">{item.title}</span>
          <span className={`rounded-lg px-3 py-1 font-mono text-on-dark ${elapsed > seconds ? "bg-primary" : "bg-surface-dark"}`} role="timer">
            {mmss(elapsed)} / {mmss(seconds)}
          </span>
        </div>
        <p className="mt-2 text-sm leading-relaxed">{item.prompt}</p>
      </div>
      {item.exhibit && <ExhibitCard exhibit={item.exhibit} />}
      <textarea className="field min-h-28" aria-label={ask} placeholder={ask} value={text} onChange={(e) => setText(e.target.value)} />
      {revealedAfter === null ? (
        <button type="button" className="btn-primary" onClick={() => setRevealedAfter((Date.now() - startedAt) / 1000)}>
          Compare with the model
        </button>
      ) : (
        <div className="panel text-sm">
          <div className="font-semibold">Model</div>
          <ul className="mt-1 list-disc pl-5">{item.ideal.map((i) => <li key={i}>{i}</li>)}</ul>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span>How close were you?</span>
            {["Got it", "Partly", "Missed"].map((m) => (
              <button key={m} type="button" className="btn-secondary" disabled={marked} onClick={() => { setMarks([...marks, m]); setMarked(true); }}>
                {m}
              </button>
            ))}
            <button type="button" className="btn-primary" onClick={next}>Next</button>
          </div>
        </div>
      )}
      {marks.length > 0 && (
        <p className="text-sm text-muted">
          This session: {["Got it", "Partly", "Missed"].map((m) => `${m.toLowerCase()} ${marks.filter((x) => x === m).length}`).join(" · ")}
        </p>
      )}
    </div>
  );
}
