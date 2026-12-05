"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Action, LiveView } from "@/lib/live/engine";
import { PAPER_MAX_SEC, PAPER_MIN_SEC, QUIET_SYNTHESIS_SEC, QUIET_WORD_LIMIT, STAGES, STAGE_INFO, type Stage } from "@/lib/live/types";
import { mmss, useNow } from "./clock";
import { LiveExhibit } from "./LiveExhibit";
import { LiveReview } from "./LiveReview";
import { SpokenAnswer } from "./SpokenAnswer";
import { TypedAnswer } from "./TypedAnswer";
import type { Take } from "./useRecorder";

export type Act = (action: Action) => Promise<boolean>;

export function LiveRunner({ id, initial }: { id: string; initial: LiveView }) {
  const [view, setView] = useState(initial);
  // Server clock minus ours, fixed at first render so server and client draw the same times
  const [offset] = useState(() => initial.serverNow - Date.now());
  const [error, setError] = useState<string | null>(null);
  const now = useNow() + offset;

  const act: Act = useCallback(
    async (action) => {
      try {
        const res = await fetch(`/api/live/${id}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(action),
        });
        const body = await res.json();
        if (!res.ok) {
          setError(body.error ?? "That did not work.");
          return false;
        }
        setError(null);
        setView(body as LiveView);
        return true;
      } catch {
        setError("Could not reach the server.");
        return false;
      }
    },
    [id],
  );

  const saveTake = useCallback(
    async (key: string, take: Take) => {
      let hasAudio = false;
      if (take.blob?.size) {
        const res = await fetch(`/api/live/${id}/audio?key=${encodeURIComponent(key)}`, { method: "PUT", body: take.blob }).catch(() => null);
        hasAudio = !!res?.ok;
      }
      await act({
        type: "recording",
        key,
        recording: { durationSec: take.durationSec, mimeType: take.blob?.type ?? null, hasAudio, transcript: take.transcript, silences: take.silences },
      });
    },
    [act, id],
  );

  const a = view.attempt;
  const label = (s: Stage) => (a.quiet && s === "structure_speak" ? "Type your structure" : STAGE_INFO[s].label);
  const sendTyped = (key: string) => (text: string) => act({ type: "typed", key, text });
  const stage = a.stage;
  const entered = Date.parse(a.stageLog[a.stageLog.length - 1].enteredAt);
  const stageSec = (now - entered) / 1000;
  const totalSec = (now - Date.parse(a.createdAt)) / 1000;
  const next = () => act({ type: "next", from: stage });

  // The paper stage ends itself
  const paperOver = stage === "structure_paper" && stageSec >= PAPER_MAX_SEC;
  const advanced = useRef(false);
  useEffect(() => {
    if (paperOver && !advanced.current) {
      advanced.current = true;
      void act({ type: "next", from: "structure_paper" });
    }
  }, [paperOver, act]);

  if (stage === "done") return <LiveReview view={view} act={act} error={error} />;

  const reached = (s: Stage) => STAGES.indexOf(stage) >= STAGES.indexOf(s);

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-10 bg-surface-dark text-on-dark">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-3">
          <div>
            <div className="text-sm font-semibold">{view.case.title}</div>
            <div className="text-xs opacity-70">{a.pacing === "candidate" ? "Candidate-led" : "Directive"}{a.quiet ? " · Quiet" : ""}</div>
          </div>
          <div className="flex items-center gap-5">
            <div className="text-right">
              <div className="text-xs opacity-70">{label(stage)}</div>
              <div className={`font-mono text-lg ${stageSec > STAGE_INFO[stage].targetSec ? "text-primary" : ""}`}>
                {mmss(stageSec)} <span className="text-xs opacity-60">/ {mmss(STAGE_INFO[stage].targetSec)}</span>
              </div>
            </div>
            <div className="text-right">
              <div className="text-xs opacity-70">Total</div>
              <div className={`font-mono text-lg ${totalSec > view.case.targetMinutes * 60 ? "text-primary" : ""}`}>
                {mmss(totalSec)} <span className="text-xs opacity-60">/ {mmss(view.case.targetMinutes * 60)}</span>
              </div>
            </div>
          </div>
        </div>
        <ol className="mx-auto flex max-w-5xl gap-1 px-4 pb-2">
          {STAGES.slice(0, -1).map((s) => (
            <li key={s} title={STAGE_INFO[s].label} className={`h-1 flex-1 rounded-full ${s === stage ? "bg-primary" : reached(s) ? "bg-on-dark/60" : "bg-on-dark/20"}`} />
          ))}
        </ol>
      </header>

      <main className="mx-auto max-w-5xl space-y-4 px-4 py-6">
        {error && <p role="alert" className="rounded-lg bg-card px-4 py-3 text-sm text-danger">{error}</p>}

        {stage === "structure_paper" ? (
          <section className="rounded-xl bg-surface-dark px-6 py-20 text-center text-on-dark">
            <h1 className="text-3xl">Write your structure on paper</h1>
            <p className="mt-2 text-sm opacity-70">Screen locked. Buckets, hypothesis, where you would start.</p>
            <div className="mt-6 font-mono text-6xl text-primary" role="timer">{mmss(Math.ceil(PAPER_MAX_SEC - stageSec))}</div>
            <button type="button" className="btn-primary mt-8" disabled={stageSec < PAPER_MIN_SEC} onClick={next}>
              {stageSec < PAPER_MIN_SEC ? `Ready in ${Math.ceil(PAPER_MIN_SEC - stageSec)}s` : "I am ready to present"}
            </button>
          </section>
        ) : (
          <>
            <section className="panel">
              <div className="text-xs font-semibold uppercase tracking-wide text-muted">The case</div>
              <p className="mt-2 leading-relaxed">{view.case.prompt}</p>
            </section>

            {(stage === "clarify" || a.clarifications.length > 0) && (
              <section className="panel">
                <h2 className="font-semibold">Clarifying questions</h2>
                <ul className="mt-2 space-y-2 text-sm">
                  {a.clarifications.map((x, i) => (
                    <li key={i}>
                      <div className="text-muted">You: {x.q}</div>
                      <div>{x.answer ?? "I don't have anything on that. Try asking it another way."}</div>
                    </li>
                  ))}
                </ul>
                {stage === "clarify" && <AskBox placeholder="Ask a clarifying question" button="Ask" onSend={(text) => act({ type: "clarify", text })} />}
              </section>
            )}

            {stage === "analysis" && (
              <section className="panel">
                <h2 className="font-semibold">Ask for data</h2>
                <p className="mt-1 text-sm text-muted">{a.quiet ? "Type what you need and why." : "Say what you need and why, out loud, then type it."} Nothing is volunteered.</p>
                <AskBox placeholder="e.g. Do we have the price and cost per unit?" button="Request" onSend={(text) => act({ type: "request", text })} />
                <ul className="mt-2 space-y-1 text-sm text-muted">
                  {a.requests.map((r, i) => (
                    <li key={i}>
                      {r.q}: {r.exhibitIds.length ? "handed over" : "nothing on that, be more specific"}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {reached("analysis") && view.exhibits.map((e) => <LiveExhibit key={e.id} ex={e} />)}

            {stage === "analysis" &&
              view.questions.map((q) => (
                <section key={q.id} className="panel">
                  <p className="font-semibold">{q.ask}</p>
                  {view.answers[q.id] ? (
                    <p className="mt-2 font-mono text-sm">Your answer: {view.answers[q.id].raw}</p>
                  ) : (
                    <>
                      <p className="mt-1 text-sm text-muted">{a.quiet ? "Work on paper." : "Work on paper and talk through it."} Enter only the final number{q.unit ? ` (${q.unit})` : ""}.</p>
                      <AskBox placeholder="Final number" button="Submit" mono onSend={(raw) => act({ type: "answer", questionId: q.id, raw })} />
                    </>
                  )}
                </section>
              ))}

            {a.quiet && stage === "structure_speak" && (
              <TypedAnswer title="Type the structure you would walk through" done={a.typed?.structure} onSubmit={sendTyped("structure")} />
            )}
            {a.quiet && stage === "brainstorm" &&
              view.brainstorm.map((q) => (
                <TypedAnswer key={q.id} title={q.ask} limitSec={q.timerSec} done={a.typed?.[`brainstorm:${q.id}`]} onSubmit={sendTyped(`brainstorm:${q.id}`)} />
              ))}
            {a.quiet && stage === "synthesis" && (
              <TypedAnswer title="The CEO walks in. Write your recommendation as you would say it." limitSec={QUIET_SYNTHESIS_SEC}
                wordLimit={QUIET_WORD_LIMIT} done={a.typed?.synthesis} onSubmit={sendTyped("synthesis")} />
            )}

            {!a.quiet && stage === "structure_speak" &&
              (a.recordings.structure ? (
                <p className="panel text-sm">Structure recorded.</p>
              ) : (
                <SpokenAnswer title="Walk the interviewer through your structure" onTake={(t) => saveTake("structure", t)} />
              ))}

            {!a.quiet && stage === "brainstorm" &&
              view.brainstorm.map((q) =>
                a.recordings[`brainstorm:${q.id}`] ? (
                  <p key={q.id} className="panel text-sm">Recorded: {q.ask}</p>
                ) : (
                  <SpokenAnswer key={q.id} title={q.ask} limitSec={q.timerSec} startLabel="Start the 2-minute timer" onTake={(t) => saveTake(`brainstorm:${q.id}`, t)} />
                ),
              )}

            {!a.quiet && stage === "synthesis" &&
              (a.recordings.synthesis ? (
                <p className="panel text-sm">Recommendation recorded.</p>
              ) : (
                <SpokenAnswer
                  title="The CEO walks in. What is your recommendation?"
                  limitSec={view.synthesisSec}
                  startLabel={`Start the ${view.synthesisSec}-second synthesis`}
                  onTake={(t) => saveTake("synthesis", t)}
                />
              ))}

            {a.nudges.length > 0 && (
              <section className="rounded-xl border border-line p-4 text-sm">
                <div className="font-semibold">Nudges used</div>
                <ul className="mt-1 list-disc pl-5">{a.nudges.map((n, i) => <li key={i}>{n.text}</li>)}</ul>
              </section>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <button type="button" className="btn-secondary" disabled={view.nudgesLeft === 0} onClick={() => act({ type: "nudge" })}>
                Nudge me (costs points, {view.nudgesLeft} left)
              </button>
              <button type="button" className="btn-primary" onClick={next}>
                {stage === "synthesis" ? "Finish and review" : `Next: ${label(STAGES[STAGES.indexOf(stage) + 1])}`}
              </button>
            </div>
            {stage === "analysis" && view.mathLeft > 0 && (
              <p className="text-right text-xs text-muted">There is still analysis you have not completed. You cannot come back to it.</p>
            )}
          </>
        )}
      </main>
    </div>
  );
}

function AskBox({ placeholder, button, onSend, mono }: { placeholder: string; button: string; onSend: (text: string) => Promise<boolean>; mono?: boolean }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="mt-3 flex gap-2"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!text.trim() || busy) return;
        setBusy(true);
        if (await onSend(text)) setText("");
        setBusy(false);
      }}
    >
      <input className={`field ${mono ? "font-mono" : ""}`} value={text} onChange={(e) => setText(e.target.value)} placeholder={placeholder} aria-label={placeholder} />
      <button type="submit" className="btn-secondary" disabled={busy || !text.trim()}>{button}</button>
    </form>
  );
}
