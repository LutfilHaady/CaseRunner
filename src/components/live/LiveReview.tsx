"use client";
import Link from "next/link";
import { useState } from "react";
import { liveScore, type LiveView } from "@/lib/live/engine";
import { fillerCount } from "@/lib/live/speech";
import { NUDGE_PENALTY, STAGE_INFO } from "@/lib/live/types";
import { mmss } from "./clock";
import { LiveExhibit } from "./LiveExhibit";
import type { Act } from "./LiveRunner";

export function LiveReview({ view, act, error }: { view: LiveView; act: Act; error: string | null }) {
  const c = view.debrief!;
  const a = view.attempt;
  const [notes, setNotes] = useState(a.notes);
  const score = liveScore({ ...a, answers: {} }, NUDGE_PENALTY);
  const asked = new Set(a.requests.flatMap((r) => r.exhibitIds));
  const math = c.questions.filter((q) => q.stage === "math");
  const spoken = [
    { key: "structure", title: "Structure", ideal: c.interviewerGuide.idealStructure },
    ...c.questions.filter((q) => q.stage === "brainstorm").map((q) => ({ key: `brainstorm:${q.id}`, title: q.ask, ideal: q.idealBuckets ?? [] })),
    { key: "synthesis", title: "Synthesis", ideal: [c.synthesis.modelAnswer, ...c.synthesis.mustInclude.map((m) => `Must include: ${m}`)] },
  ];

  return (
    <main className="mx-auto max-w-4xl space-y-4 px-4 py-8">
      <Link href="/live" className="text-sm underline">Back to live cases</Link>
      <h1 className="text-3xl">{c.title}: debrief</h1>
      <p className="text-sm text-muted">
        <span className="font-mono">{math.filter((q) => view.answers[q.id]?.correct).length}/{math.length}</span> maths correct ·{" "}
        <span className="font-mono">{a.nudges.length}</span> nudges · self-score{" "}
        <span className="font-mono">{score === null ? "not yet" : `${score}%`}</span>. A Markdown copy is saved to answer-exports/.
      </p>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}

      <section className="panel overflow-x-auto">
        <h2 className="font-semibold">Time by stage</h2>
        <table className="mt-2 w-full text-sm">
          <tbody>
            {a.stageLog.map((s) => {
              const used = s.leftAt ? (Date.parse(s.leftAt) - Date.parse(s.enteredAt)) / 1000 : 0;
              return (
                <tr key={s.stage} className="border-b border-line">
                  <td className="py-1.5">{STAGE_INFO[s.stage].label}</td>
                  <td className={`text-right font-mono ${used > STAGE_INFO[s.stage].targetSec ? "text-danger" : ""}`}>{mmss(used)}</td>
                  <td className="text-right font-mono text-muted">/ {mmss(STAGE_INFO[s.stage].targetSec)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      {spoken.map(({ key, title, ideal }) => {
        const r = a.recordings[key];
        const typed = a.typed?.[key];
        return (
          <section key={key} className="panel">
            <h2 className="font-semibold">{title}</h2>
            {a.quiet ? (
              <p className="mt-2 whitespace-pre-line text-sm">{typed || "Nothing typed."}</p>
            ) : r ? (
              <>
                {r.hasAudio && <audio controls preload="none" className="mt-2 w-full" src={`/api/live/${a.id}/audio?key=${encodeURIComponent(key)}`} />}
                <p className="mt-2 text-sm text-muted">
                  {mmss(r.durationSec)} spoken · {r.silences.length} long silences
                  {r.silences.length > 0 && ` (${r.silences.map((s) => `${s.sec}s at ${mmss(s.atSec)}`).join(", ")})`} ·{" "}
                  {r.transcript ? `${fillerCount(r.transcript)} filler words (browsers often drop "um", so treat as a minimum)` : "no transcript"}
                </p>
                {r.transcript && <p className="mt-2 text-sm">{r.transcript}</p>}
              </>
            ) : (
              <p className="mt-2 text-sm text-muted">Not recorded.</p>
            )}
            <details className="mt-3 text-sm">
              <summary className="min-h-10 cursor-pointer font-medium">Compare with the model</summary>
              <ul className="list-disc pl-5">{ideal.map((i) => <li key={i}>{i}</li>)}</ul>
            </details>
          </section>
        );
      })}

      <section className="panel">
        <h2 className="font-semibold">Maths</h2>
        {math.map((q) => (
          <div key={q.id} className="mt-3 border-t border-line pt-3 text-sm">
            <p className="font-medium">{q.ask}</p>
            <p className={`font-mono ${view.answers[q.id]?.correct ? "text-success" : "text-danger"}`}>
              You: {view.answers[q.id]?.raw ?? "not answered"} · Correct: {q.answer} {q.unit}
            </p>
            <ol className="list-decimal pl-5">{q.solutionSteps.map((s) => <li key={s}>{s}</li>)}</ol>
            {q.soWhat && <p className="mt-1">So what: {q.soWhat}</p>}
          </div>
        ))}
      </section>

      <section className="panel">
        <h2 className="font-semibold">Exhibits you never asked for</h2>
        <p className="text-sm text-muted">{c.exhibits.every((e) => asked.has(e.id)) ? "None. You asked for everything." : "Work out which question would have unlocked each."}</p>
        <div className="mt-2 space-y-3">
          {c.exhibits.filter((e) => !asked.has(e.id)).map((e) => (
            <div key={e.id}>
              <LiveExhibit ex={e} />
              <p className="mt-1 text-sm">Insight: {e.expectedInsight}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="panel">
        <h2 className="font-semibold">Rubric (1 to 5)</h2>
        {c.rubric.map((r) => (
          <div key={r.dim} className="mt-3 border-t border-line pt-3 text-sm">
            <p className="font-medium">{r.dim}</p>
            <p className="text-muted">{Object.entries(r.anchors).map(([k, v]) => `${k}: ${v}`).join(" · ")}</p>
            {(["self", "partner"] as const).map((who) => (
              <div key={who} className="mt-2 flex flex-wrap items-center gap-2">
                <span className="w-16 capitalize">{who}</span>
                {[1, 2, 3, 4, 5].map((n) => {
                  const on = (who === "self" ? a.selfScores : a.partnerScores)[r.dim] === n;
                  return (
                    <button key={n} type="button" aria-pressed={on} onClick={() => act({ type: "score", dim: r.dim, value: n, who })}
                      className={`size-10 rounded-lg font-mono ${on ? "bg-ink text-on-dark" : "border border-line bg-canvas"}`}>
                      {n}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        ))}
      </section>

      <section className="panel">
        <label htmlFor="notes" className="font-semibold">Notes to yourself</label>
        <textarea id="notes" className="field mt-2 min-h-28" value={notes} onChange={(e) => setNotes(e.target.value)} />
        <button type="button" className="btn-primary mt-2" onClick={() => act({ type: "notes", text: notes })}>
          {notes === a.notes ? "Saved" : "Save notes"}
        </button>
      </section>
    </main>
  );
}
