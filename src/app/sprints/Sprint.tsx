"use client";
import { useEffect, useState } from "react";
import { GENERATORS, checkItem, median, type SprintItem } from "@/lib/sprints";

const LENGTH = 10;
const TARGET = 95;
const KEY = "caserunner.sprints";

type Result = { item: SprintItem; raw: string; ok: boolean; sec: number };
type Past = { at: string; label: string; accuracy: number; medianSec: number };

export function Sprint() {
  const [genId, setGenId] = useState("mixed");
  const [item, setItem] = useState<SprintItem | null>(null);
  const [shownAt, setShownAt] = useState(0);
  const [said, setSaid] = useState(false);
  const [raw, setRaw] = useState("");
  const [results, setResults] = useState<Result[]>([]);
  const [past, setPast] = useState<Past[]>([]);

  useEffect(() => {
    try {
      // localStorage only exists in the browser, so it has to be read after mount
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setPast(JSON.parse(localStorage.getItem(KEY) ?? "[]"));
    } catch {
      // no history available
    }
  }, []);

  const make = () => {
    const g = GENERATORS.find((x) => x.id === genId) ?? GENERATORS[Math.floor(Math.random() * GENERATORS.length)];
    setItem(g.make(Math.random));
    setShownAt(Date.now());
    setSaid(false);
    setRaw("");
  };

  const done = results.length >= LENGTH;
  const accuracy = results.length ? Math.round((results.filter((r) => r.ok).length / results.length) * 100) : 0;
  const med = median(results.map((r) => r.sec));
  const last = results[results.length - 1];

  function submit() {
    if (!item || !said || !raw.trim()) return;
    const next = [...results, { item, raw, ok: checkItem(item, raw), sec: Math.round((Date.now() - shownAt) / 100) / 10 }];
    setResults(next);
    if (next.length < LENGTH) return make();
    setItem(null);
    const entry: Past = {
      at: new Date().toISOString(),
      label: GENERATORS.find((x) => x.id === genId)?.label ?? "Mixed",
      accuracy: Math.round((next.filter((r) => r.ok).length / next.length) * 100),
      medianSec: median(next.map((r) => r.sec)),
    };
    const history = [entry, ...past].slice(0, 20);
    setPast(history);
    try {
      localStorage.setItem(KEY, JSON.stringify(history));
    } catch {
      // history is a convenience only
    }
  }

  return (
    <div className="space-y-4">
      {!item && (
        <div className="panel flex flex-wrap items-center gap-3">
          <select className="field max-w-xs" aria-label="Sprint type" value={genId} onChange={(e) => setGenId(e.target.value)}>
            <option value="mixed">Mixed</option>
            {GENERATORS.map((g) => <option key={g.id} value={g.id}>{g.label}</option>)}
          </select>
          <button type="button" className="btn-primary" onClick={() => { setResults([]); make(); }}>
            {done ? "Another sprint" : `Start ${LENGTH} items`}
          </button>
        </div>
      )}

      {results.length > 0 && (
        <p className="text-sm">
          Accuracy <span className={`font-mono ${accuracy >= TARGET ? "text-success" : "text-danger"}`}>{accuracy}%</span> (target {TARGET}%) ·
          median <span className="font-mono">{med.toFixed(1)}s</span> · <span className="font-mono">{results.length}/{LENGTH}</span>
        </p>
      )}

      {item && (
        <div className="rounded-xl bg-surface-dark p-5 text-on-dark">
          <p className="text-lg">{item.prompt}</p>
          <label className="mt-4 flex min-h-10 items-center gap-2 text-sm">
            <input type="checkbox" className="size-4" checked={said} onChange={(e) => setSaid(e.target.checked)} />
            I said the set-up out loud first
          </label>
          <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); submit(); }}>
            <input key={results.length} className="field font-mono" disabled={!said} value={raw} onChange={(e) => setRaw(e.target.value)}
              aria-label="Answer" placeholder={said ? `Answer${item.unit ? ` in ${item.unit}` : ""}` : "Locked until you say the set-up"} />
            <button type="submit" className="btn-primary" disabled={!said || !raw.trim()}>Submit</button>
          </form>
        </div>
      )}

      {last && item && (
        <p className={`text-sm ${last.ok ? "text-success" : "text-danger"}`}>
          Last: {last.ok ? "correct" : `wrong, it was ${last.item.answer} ${last.item.unit}. ${last.item.setup}`}
        </p>
      )}

      {done && (
        <ul className="space-y-2 text-sm">
          {results.map((r, i) => (
            <li key={i} className="panel">
              <p>{r.item.prompt}</p>
              <p className={`font-mono ${r.ok ? "text-success" : "text-danger"}`}>
                You: {r.raw} · Correct: {r.item.answer} {r.item.unit} · {r.sec}s
              </p>
              <p className="text-muted">{r.item.setup}</p>
            </li>
          ))}
        </ul>
      )}

      {!item && past.length > 0 && (
        <section className="panel text-sm">
          <h2 className="font-semibold">Recent sprints (this browser)</h2>
          {past.map((p) => (
            <p key={p.at} className="font-mono">
              {new Date(p.at).toLocaleDateString("en-SG")} · {p.accuracy}% · {p.medianSec.toFixed(1)}s · {p.label}
            </p>
          ))}
        </section>
      )}
    </div>
  );
}
