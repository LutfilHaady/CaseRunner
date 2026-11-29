"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { clock } from "@/lib/format";
import { wordCount } from "@/lib/grading";

type Phase = "ready" | "starting" | "speaking" | "note" | "saving" | "done" | "error";

/**
 * Camera-free stand-in for the video question: one 60-second window to say the
 * recommendation out loud (nothing is recorded), then a short written note of what was said.
 */
export function FinalRecommendation({
  open,
  onClose,
  attemptId,
  prompt,
  speakSeconds,
  alreadyStarted,
  autoStart,
  onSubmitted,
}: {
  open: boolean;
  onClose: () => void;
  attemptId: string;
  prompt: string;
  speakSeconds: number;
  alreadyStarted: boolean;
  autoStart: boolean;
  onSubmitted: () => void;
}) {
  const [rawPhase, setPhase] = useState<Phase>("ready");
  // Speaking window claimed earlier (e.g. before a refresh): go straight to the note
  const phase: Phase = alreadyStarted && rawPhase === "ready" ? "note" : rawPhase;
  const [elapsed, setElapsed] = useState(0);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const startedAt = useRef(0);
  const spoke = useRef(0);
  const autoStarted = useRef(false);

  const start = useCallback(async () => {
    if (phase !== "ready") return;
    setPhase("starting");
    const res = await fetch(`/api/attempts/${attemptId}/recording`, { method: "POST" });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      if (res.status === 409) return setPhase("note");
      setError(body.error ?? "Could not start");
      return setPhase("error");
    }
    startedAt.current = performance.now();
    setElapsed(0);
    setPhase("speaking");
  }, [attemptId, phase]);

  const finishSpeaking = useCallback(() => {
    spoke.current = Math.min(speakSeconds, Math.round((performance.now() - startedAt.current) / 1000));
    setPhase("note");
  }, [speakSeconds]);

  useEffect(() => {
    if (phase !== "speaking") return;
    const t = setInterval(() => {
      const s = (performance.now() - startedAt.current) / 1000;
      setElapsed(s);
      if (s >= speakSeconds) finishSpeaking();
    }, 200);
    return () => clearInterval(t);
  }, [finishSpeaking, phase, speakSeconds]);

  useEffect(() => {
    if (open && autoStart && phase === "ready" && !autoStarted.current) {
      autoStarted.current = true;
      start();
    }
  }, [autoStart, open, phase, start]);

  const submit = async () => {
    setPhase("saving");
    const res = await fetch(`/api/attempts/${attemptId}/final`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ transcript: note.trim(), durationSec: spoke.current || speakSeconds }),
    });
    if (res.ok) {
      setPhase("done");
      onSubmitted();
    } else {
      setError((await res.json().catch(() => ({}))).error ?? "Could not submit");
      setPhase("error");
    }
  };

  const locked = phase === "speaking" || phase === "starting" || phase === "saving";
  const remaining = Math.max(0, speakSeconds - elapsed);

  return (
    <Modal open={open} onClose={locked ? undefined : onClose} closable={!locked} dark width={680}>
      <div className="p-6">
        <div className="rounded-xl bg-white p-4 text-[14px] leading-relaxed text-cr-ink">
          <div className="mb-1 text-[12px] font-semibold uppercase tracking-wide text-cr-teal">Final recommendation</div>
          {prompt}
        </div>

        {(phase === "ready" || phase === "starting") && (
          <div className="mt-8 flex flex-col items-center gap-4 text-center">
            <p className="max-w-md text-[13.5px] text-gray-300">
              When you start, you have {speakSeconds} seconds to say your recommendation out loud, as if to the CEO. Nothing is recorded. You
              only get one attempt.
            </p>
            <button
              onClick={start}
              disabled={phase === "starting"}
              className="rounded-full bg-red-600 px-7 py-3 text-[15px] font-semibold text-white shadow-lg hover:bg-red-500 disabled:opacity-60"
              type="button"
            >
              {phase === "starting" ? "Starting…" : "Start speaking"}
            </button>
          </div>
        )}

        {phase === "speaking" && (
          <div className="mt-8 flex flex-col items-center gap-4">
            <div className="flex items-center gap-2 text-[13px] font-semibold uppercase tracking-wide text-red-400">
              <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-red-500" /> Speak now
            </div>
            <div className="text-6xl font-semibold tabular-nums">{clock(remaining * 1000)}</div>
            <div className="h-1.5 w-full max-w-md overflow-hidden rounded-full bg-white/15">
              <div className="h-full bg-red-500 transition-[width]" style={{ width: `${(elapsed / speakSeconds) * 100}%` }} />
            </div>
            <p className="text-[12.5px] text-gray-400">Answer first → 2–3 supporting points with numbers → key risk → next step</p>
            <button onClick={finishSpeaking} className="rounded-full border border-white/30 px-5 py-2 text-[13px] hover:bg-white/10" type="button">
              I&apos;m done
            </button>
          </div>
        )}

        {(phase === "note" || phase === "saving") && (
          <div className="mt-6">
            <div className="text-[14px] font-semibold">Time&apos;s up. Briefly write down what you said.</div>
            <p className="mt-1 text-[12.5px] text-gray-400">
              Bullet points are fine. This is what Review mode compares with the model answer (and, if enabled, gives AI feedback on). It
              does not count towards the test time.
            </p>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={6}
              autoFocus
              placeholder="e.g. Recommend X because … (numbers). Main risk … Next step …"
              className="mt-3 w-full rounded-xl border border-white/15 bg-white/5 p-3 text-[14px] text-white outline-none placeholder:text-gray-500 focus:border-cr-teal"
            />
            <div className="mt-3 flex items-center justify-between">
              <span className="text-[12px] text-gray-400">Word Count: {wordCount(note)}</span>
              <button
                onClick={submit}
                disabled={phase === "saving"}
                className="rounded-full bg-cr-green px-6 py-2 text-[14px] font-semibold text-white hover:brightness-110 disabled:opacity-60"
                type="button"
              >
                {phase === "saving" ? "Submitting…" : "Submit recommendation"}
              </button>
            </div>
          </div>
        )}

        {phase === "done" && <div className="mt-8 text-center text-[14px] font-medium text-green-400">Recommendation submitted. Thank you!</div>}
        {phase === "error" && (
          <div className="mt-6 text-center text-[13px] text-red-300">
            {error}{" "}
            <button onClick={() => setPhase("note")} className="underline" type="button">
              Try again
            </button>
          </div>
        )}
      </div>
    </Modal>
  );
}
