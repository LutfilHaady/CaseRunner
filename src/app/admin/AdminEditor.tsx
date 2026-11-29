"use client";
import { useMemo, useState } from "react";
import type { CaseDef } from "@/lib/types";

const TEMPLATE: CaseDef = {
  id: "new-case",
  title: "New Case",
  client: "Client name",
  industry: "Industry",
  summary: "One-sentence summary shown on the dashboard.",
  difficulty: "Medium",
  durationMinutes: 35,
  intro: "Hi! I'm Ray, your case guide.\n\nDescribe the client situation here.",
  introExhibitIds: [],
  exhibits: [
    { id: "ex1", title: "Exhibit 1: Example table", kind: "table", columns: ["Metric", "Value"], rows: [["Revenue ($M)", "100"]] },
  ],
  questions: [
    {
      id: "q1",
      type: "mcq",
      prompt: "Example multiple-choice question?",
      options: ["Option A", "Option B", "Option C"],
      answer: 0,
      expectedMinutes: 2,
      explanation: "Why A is correct.",
    },
    {
      id: "q2",
      type: "numeric",
      prompt: "Example numeric question (in $M)?",
      exhibitIds: ["ex1"],
      answer: 100,
      tolerancePct: 1,
      unit: "$M",
      unitScale: 1000000,
      expectedMinutes: 3,
      explanation: "Read directly from Exhibit 1.",
    },
    {
      id: "q3",
      type: "video",
      prompt: "In 60 seconds, give your recommendation to the CEO.",
      prepSeconds: 240,
      recordSeconds: 60,
      modelAnswer: "Answer first, supporting points, risk, next step.",
      expectedMinutes: 0,
      explanation: "Structure: answer first, 2–3 numbers, risk + next step.",
    },
  ],
};

const field = "w-full rounded-lg border border-gray-300 px-3 py-2 text-[13.5px] outline-none focus:border-cr-blue";

export function AdminEditor({ initialCases }: { initialCases: CaseDef[] }) {
  const [cases, setCases] = useState(initialCases);
  const [selected, setSelected] = useState<string | null>(initialCases[0]?.id ?? null);
  const [json, setJson] = useState(() => JSON.stringify(initialCases[0] ?? TEMPLATE, null, 2));
  const [errors, setErrors] = useState<string[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const parsed = useMemo(() => {
    try {
      return JSON.parse(json) as CaseDef;
    } catch {
      return null;
    }
  }, [json]);

  const load = (c: CaseDef | null) => {
    setSelected(c?.id ?? null);
    setJson(JSON.stringify(c ?? TEMPLATE, null, 2));
    setErrors([]);
    setMsg(null);
  };

  const setMeta = (k: keyof CaseDef, v: string | number) => {
    if (!parsed) return;
    setJson(JSON.stringify({ ...parsed, [k]: v }, null, 2));
  };

  const save = async () => {
    setErrors([]);
    setMsg(null);
    if (!parsed) return setErrors(["JSON does not parse"]);
    setSaving(true);
    const res = await fetch("/api/admin/cases", { method: "PUT", headers: { "Content-Type": "application/json" }, body: json });
    const body = await res.json();
    setSaving(false);
    if (!res.ok) return setErrors(body.errors ?? [body.error ?? "Save failed"]);
    setCases((cs) => {
      const i = cs.findIndex((c) => c.id === parsed.id);
      return i >= 0 ? cs.map((c) => (c.id === parsed.id ? parsed : c)) : [...cs, parsed];
    });
    setSelected(parsed.id);
    setMsg("Saved");
  };

  const del = async () => {
    if (!selected || !confirm(`Delete case "${selected}" and all its attempts? This cannot be undone.`)) return;
    const res = await fetch(`/api/admin/cases?id=${encodeURIComponent(selected)}`, { method: "DELETE" });
    if (res.ok) {
      const rest = cases.filter((c) => c.id !== selected);
      setCases(rest);
      load(rest[0] ?? null);
    }
  };

  const upload = async (file: File) => {
    const text = await file.text();
    setSelected(null);
    setJson(text);
    setMsg(`Loaded ${file.name} — review and press Save`);
  };

  const qCount = parsed?.questions?.length ?? 0;
  const mins = parsed?.questions?.reduce((s, q) => s + (q.type === "video" ? 0 : q.expectedMinutes || 0), 0) ?? 0;

  return (
    <div className="mt-6 grid grid-cols-[240px_1fr] gap-6">
      <aside className="space-y-2">
        {cases.map((c) => (
          <button
            key={c.id}
            onClick={() => load(c)}
            className={`block w-full rounded-xl px-3 py-2.5 text-left text-[13px] ${selected === c.id ? "bg-cr-blue text-white" : "bg-white hover:bg-gray-50"} shadow-sm ring-1 ring-black/5`}
            type="button"
          >
            <div className="font-medium">{c.title}</div>
            <div className={`text-[11.5px] ${selected === c.id ? "text-blue-100" : "text-gray-400"}`}>{c.id}</div>
          </button>
        ))}
        <button onClick={() => load(null)} className="w-full rounded-xl border border-dashed border-gray-300 px-3 py-2.5 text-[13px] text-gray-600 hover:bg-white" type="button">
          + New case from template
        </button>
        <label className="block w-full cursor-pointer rounded-xl border border-dashed border-gray-300 px-3 py-2.5 text-center text-[13px] text-gray-600 hover:bg-white">
          Upload JSON…
          <input type="file" accept="application/json,.json" className="hidden" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
        </label>
      </aside>

      <section className="space-y-4">
        <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-black/5">
          <div className="grid grid-cols-2 gap-3">
            {(
              [
                ["id", "ID (slug)"],
                ["title", "Title"],
                ["client", "Client"],
                ["industry", "Industry"],
              ] as const
            ).map(([k, label]) => (
              <label key={k} className="text-[12px] text-gray-500">
                {label}
                <input className={field} value={(parsed?.[k] as string) ?? ""} onChange={(e) => setMeta(k, e.target.value)} disabled={!parsed} />
              </label>
            ))}
            <label className="text-[12px] text-gray-500">
              Duration (minutes)
              <input
                className={field}
                type="number"
                value={parsed?.durationMinutes ?? 35}
                onChange={(e) => setMeta("durationMinutes", Number(e.target.value))}
                disabled={!parsed}
              />
            </label>
            <label className="text-[12px] text-gray-500">
              Difficulty
              <select className={field} value={parsed?.difficulty ?? "Medium"} onChange={(e) => setMeta("difficulty", e.target.value)} disabled={!parsed}>
                <option>Easy</option>
                <option>Medium</option>
                <option>Hard</option>
              </select>
            </label>
            <label className="col-span-2 text-[12px] text-gray-500">
              Summary
              <input className={field} value={parsed?.summary ?? ""} onChange={(e) => setMeta("summary", e.target.value)} disabled={!parsed} />
            </label>
          </div>
          <p className="mt-3 text-[12px] text-gray-500">
            {qCount} questions · {mins} expected minutes (excluding video) {parsed && mins > parsed.durationMinutes ? "⚠ exceeds duration" : ""}
          </p>
        </div>

        <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-black/5">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-[14px] font-semibold">Full case JSON</h2>
            {!parsed && <span className="text-[12px] text-red-600">Invalid JSON</span>}
          </div>
          <textarea
            value={json}
            onChange={(e) => setJson(e.target.value)}
            spellCheck={false}
            className="h-[480px] w-full rounded-xl border border-gray-200 bg-gray-50 p-3 font-mono text-[12px] leading-relaxed outline-none focus:border-cr-blue"
          />
          <details className="mt-2 text-[12px] text-gray-500">
            <summary className="cursor-pointer">Question type reference</summary>
            <pre className="mt-2 whitespace-pre-wrap rounded-lg bg-gray-50 p-3 font-mono text-[11.5px]">{`mcq:         options[], answer (index)
multi:       options[], selectCount, answer (indexes)
rank:        options[], answer (all indexes in correct order)
select_rank: options[], selectCount, answer (ordered top-K indexes)
numeric:     answer, tolerancePct | toleranceAbs, unit, unitScale (e.g. 1000000 for $M)
text:        minWords, maxWords, keywords[], modelAnswer
video:       prepSeconds, recordSeconds, modelAnswer   (must be last)
all:         id, prompt, preamble?, exhibitIds?, expectedMinutes, weight?, explanation
exhibits:    table {columns, rows, highlightRows?} | bar/line {categories, series[{name, values}], unit?, reference?} | text {body}`}</pre>
          </details>
          {errors.length > 0 && (
            <ul className="mt-3 list-disc space-y-0.5 pl-5 text-[12.5px] text-red-700">
              {errors.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          )}
          <div className="mt-4 flex items-center gap-3">
            <button onClick={save} disabled={saving || !parsed} className="rounded-full bg-cr-green px-5 py-2 text-[13.5px] font-semibold text-white disabled:opacity-50" type="button">
              {saving ? "Saving…" : "Validate & save"}
            </button>
            {selected && (
              <button onClick={del} className="rounded-full px-4 py-2 text-[13px] text-red-600 hover:bg-red-50" type="button">
                Delete case
              </button>
            )}
            {msg && <span className="text-[12.5px] text-gray-500">{msg}</span>}
          </div>
        </div>
      </section>
    </div>
  );
}
