"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SupportModal } from "@/components/SupportModal";
import { ExhibitCard } from "@/components/exhibits/ExhibitView";
import { ConfirmDialog, Modal } from "@/components/ui/Modal";
import { clock, formatResponse } from "@/lib/format";
import { wordCount } from "@/lib/grading";
import { weightedProgress } from "@/lib/progress";
import type { AttemptState, Exhibit, PublicQuestion, Response } from "@/lib/types";
import { McqAnswer, MultiAnswer, RankAnswer, SelectRankAnswer } from "./answers";
import { BotMessage, Paragraphs, TypingIndicator, UserMessage } from "./Chat";
import { Sidebar } from "./Sidebar";
import { TopBar } from "./TopBar";
import { TourOverlay, WelcomeModal } from "./Tour";
import { useProctoring } from "./useProctoring";
import { FinalRecommendation } from "./FinalRecommendation";

const ACKS = ["Thanks", "Great!", "Thank you"];
const ACK_LIKE = /^(thanks|thank you|great)/i;

export function TestRunner({ attemptId }: { attemptId: string }) {
  const [state, setState] = useState<AttemptState | null>(null);
  const [offset, setOffset] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [touring, setTouring] = useState(false);
  const [lightbox, setLightbox] = useState<string | null>(null);
  const [support, setSupport] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [recorderOpen, setRecorderOpen] = useState(false);
  const [autoStart, setAutoStart] = useState(false);
  const [typing, setTyping] = useState(false);
  const [input, setInput] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);
  const autoOpened = useRef(false);

  const apply = useCallback((s: AttemptState) => {
    setState(s);
    setOffset(s.serverNow - Date.now());
  }, []);

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      const res = await fetch(`/api/attempts/${attemptId}`, { cache: "no-store" });
      const body = await res.json();
      if (!res.ok) setError(body.error ?? "Could not load the test");
      else apply(body);
    } catch {
      setError("Connection problem — retrying…");
    } finally {
      setRefreshing(false);
    }
  }, [apply, attemptId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch of server state
    load();
  }, [load]);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, []);

  const status = state?.attempt.status;
  const { guard } = useProctoring(attemptId, status === "in_progress" || status === "video");
  const serverNow = now + offset;

  const c = state?.case;
  const caseQs = useMemo(() => (c ? c.questions.filter((q) => q.type !== "video") : []), [c]);
  const videoQ = c?.questions.find((q) => q.type === "video") as Extract<PublicQuestion, { type: "video" }> | undefined;
  const answered = useMemo(() => new Map((state?.answers ?? []).map((a) => [a.questionId, a])), [state?.answers]);
  const activeQ = status === "in_progress" ? caseQs.find((q) => !answered.has(q.id)) : undefined;

  const caseRemaining =
    status === "pending" || !state?.caseDeadline ? (c?.durationMinutes ?? 35) * 60_000 : state.caseDeadline - serverNow;
  const prepRemaining = state?.prepDeadline ? state.prepDeadline - serverNow : 0;
  const caseExpired = status === "in_progress" && caseRemaining <= 0;

  // When the case timer runs out, ask the server to reconcile until it moves us on
  useEffect(() => {
    if (!caseExpired) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- server reconciles the timeout
    load();
    const t = setInterval(load, 2500);
    return () => clearInterval(t);
  }, [caseExpired, load]);

  // When prep ends, open the final recommendation and start the speaking window automatically
  useEffect(() => {
    if (status === "video" && state?.prepDeadline && prepRemaining <= 0 && !state.attempt.recordingStartedAt && !autoOpened.current) {
      autoOpened.current = true;
      setAutoStart(true);
      setRecorderOpen(true);
    }
  }, [prepRemaining, state, status]);

  // Keep the server in charge if the recording window lapses
  useEffect(() => {
    if (status !== "video") return;
    const t = setInterval(load, 30_000);
    return () => clearInterval(t);
  }, [status, load]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [state?.answers.length, status, typing]);

  const exhibitsById = useMemo(() => new Map((c?.exhibits ?? []).map((e) => [e.id, e])), [c]);
  const shownExhibits: Exhibit[] = useMemo(() => {
    if (!c || status === "pending") return [];
    const ids: string[] = [...(c.introExhibitIds ?? [])];
    for (const q of caseQs) {
      ids.push(...(q.exhibitIds ?? []));
      if (q.id === activeQ?.id) break;
    }
    return [...new Set(ids)].map((id) => exhibitsById.get(id)).filter(Boolean) as Exhibit[];
  }, [activeQ?.id, c, caseQs, exhibitsById, status]);

  const start = async (tourTaken: boolean) => {
    setTouring(false);
    const res = await fetch(`/api/attempts/${attemptId}/start`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tourTaken }),
    });
    const body = await res.json();
    if (res.ok) apply(body);
    else setError(body.error);
  };

  const submitAnswer = async (q: PublicQuestion, response: Response) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/attempts/${attemptId}/answers`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ questionId: q.id, response }),
      });
      const body = await res.json();
      if (!res.ok) {
        setError(body.error ?? "Could not submit");
        if (res.status === 409) load();
        return;
      }
      setInput("");
      setTyping(true);
      apply(body);
      setTimeout(() => setTyping(false), 900);
    } catch {
      setError("Connection problem — your answer was not sent. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const submitTest = async () => {
    setBusy(true);
    const res = await fetch(`/api/attempts/${attemptId}/submit`, { method: "POST" });
    const body = await res.json();
    setBusy(false);
    setConfirm(false);
    setRecorderOpen(false);
    if (res.ok) apply(body);
    else setError(body.error);
  };

  if (!state || !c) {
    return (
      <div className="flex h-screen items-center justify-center text-sm text-gray-500">
        {error ? (
          <div className="text-center">
            <p className="text-red-600">{error}</p>
            <Link href="/dashboard" className="mt-3 inline-block text-cr-blue hover:underline">
              Back to dashboard
            </Link>
          </div>
        ) : (
          "Loading your case…"
        )}
      </div>
    );
  }

  const startedAt = state.attempt.startedAt;
  const progress = weightedProgress(c.questions, new Set(answered.keys()), status === "completed");
  const inputQ = activeQ && (activeQ.type === "numeric" || activeQ.type === "text") && !typing ? activeQ : undefined;
  const wc = wordCount(input);
  const overLimit = inputQ?.type === "text" && inputQ.maxWords ? wc > inputQ.maxWords : false;
  const canSend = Boolean(inputQ && input.trim() && !busy && !overLimit);

  const send = () => {
    if (!inputQ || !canSend) return;
    submitAnswer(inputQ, inputQ.type === "numeric" ? { type: "numeric", raw: input } : { type: "text", text: input.trim() });
  };

  let timeLabel = "Time Left";
  let timeMs = caseRemaining;
  if (status === "video") {
    timeLabel = "Prep Time Left";
    timeMs = prepRemaining;
  } else if (status === "completed") timeMs = 0;

  // ----- transcript -----
  const blocks: React.ReactNode[] = [];
  if (startedAt) {
    blocks.push(
      <BotMessage key="intro" at={startedAt}>
        <Paragraphs text={c.intro} />
      </BotMessage>,
    );
    (c.introExhibitIds ?? []).forEach((id) => {
      const ex = exhibitsById.get(id);
      if (ex)
        blocks.push(
          <div key={`intro-${id}`} className="pl-[42px]">
            <div className="max-w-[720px]">
              <ExhibitCard exhibit={ex} onExpand={() => setLightbox(id)} />
            </div>
          </div>,
        );
    });

    let prevAt = startedAt;
    for (let i = 0; i < caseQs.length; i++) {
      const q = caseQs[i];
      const ans = answered.get(q.id);
      const isActive = q.id === activeQ?.id;
      if (!ans && !isActive) break;
      if (isActive && typing) {
        blocks.push(<TypingIndicator key="typing" />);
        break;
      }
      if (i > 0 && !(q.preamble && ACK_LIKE.test(q.preamble)))
        blocks.push(
          <BotMessage key={`ack-${q.id}`} at={prevAt}>
            {ACKS[(i - 1) % ACKS.length]}
          </BotMessage>,
        );
      if (q.preamble)
        blocks.push(
          <BotMessage key={`pre-${q.id}`} at={prevAt}>
            <Paragraphs text={q.preamble} />
          </BotMessage>,
        );
      (q.exhibitIds ?? []).forEach((id) => {
        const ex = exhibitsById.get(id);
        if (ex)
          blocks.push(
            <div key={`ex-${q.id}-${id}`} className="pl-[42px]">
              <div className="max-w-[720px]">
                <ExhibitCard exhibit={ex} onExpand={() => setLightbox(id)} />
              </div>
            </div>,
          );
      });
      blocks.push(
        <BotMessage key={`q-${q.id}`} header={`Question ${i + 1}`} at={prevAt} wide={isActive && q.type === "rank"}>
          <Paragraphs text={q.prompt} />
          {isActive && q.type === "numeric" && q.unit && (
            <p className="mt-2 text-[12px] text-cr-muted">Type your answer below (unit: {q.unit}).</p>
          )}
          {isActive && q.type === "text" && (
            <p className="mt-2 text-[12px] text-cr-muted">
              Type your answer below{q.maxWords ? ` (max ${q.maxWords} words)` : ""}.
            </p>
          )}
        </BotMessage>,
      );
      if (isActive && "options" in q) {
        blocks.push(
          <div key={`ctl-${q.id}`} className={q.type === "mcq" || q.type === "multi" ? "flex justify-end" : "pl-[42px]"}>
            {q.type === "mcq" && <McqAnswer key={q.id} seed={attemptId + q.id} options={q.options} busy={busy} onSubmit={(r) => submitAnswer(q, r)} />}
            {q.type === "multi" && (
              <MultiAnswer key={q.id} seed={attemptId + q.id} options={q.options} selectCount={q.selectCount} busy={busy} onSubmit={(r) => submitAnswer(q, r)} />
            )}
            {q.type === "rank" && <RankAnswer key={q.id} seed={attemptId + q.id} options={q.options} busy={busy} onSubmit={(r) => submitAnswer(q, r)} />}
            {q.type === "select_rank" && (
              <SelectRankAnswer key={q.id} seed={attemptId + q.id} options={q.options} selectCount={q.selectCount} busy={busy} onSubmit={(r) => submitAnswer(q, r)} />
            )}
          </div>,
        );
      }
      if (ans) {
        blocks.push(
          <UserMessage key={`a-${q.id}`} text={formatResponse(q, ans.response)} at={ans.submittedAt} muted={ans.response.type === "skipped"} />,
        );
        prevAt = ans.submittedAt;
      }
    }

    const caseDone = status === "video" || status === "completed";
    if (caseDone && state.attempt.endReason === "timeout")
      blocks.push(
        <BotMessage key="timeout" at={state.attempt.caseEndedAt}>
          Time is up for the written part of the case. Remaining questions have been closed.
        </BotMessage>,
      );

    const videoReached = videoQ && caseDone && state.attempt.videoPrepStartedAt;
    if (videoReached && !(typing && status === "video")) {
      const at = state.attempt.videoPrepStartedAt!;
      if (videoQ.preamble)
        blocks.push(
          <BotMessage key="v-pre" at={at}>
            <Paragraphs text={videoQ.preamble} />
          </BotMessage>,
        );
      blocks.push(
        <BotMessage key="v-q" header={`Question ${caseQs.length + 1}`} at={at}>
          <Paragraphs text={videoQ.prompt} />
          {status === "video" && (
            <>
              <p className="mt-2 text-[13px] text-cr-muted">
                You have {Math.round(videoQ.prepSeconds / 60)} minutes to prepare (use your scratch paper), then {videoQ.recordSeconds}{" "}
                seconds to say your recommendation out loud. The speaking window opens automatically when preparation time ends. You only get
                one attempt.
              </p>
              <button
                onClick={() => {
                  setAutoStart(false);
                  setRecorderOpen(true);
                }}
                className="mt-3 rounded-full bg-cr-blue px-5 py-2 text-[13.5px] font-semibold text-white hover:brightness-110"
                type="button"
              >
                I&apos;m ready to answer
              </button>
            </>
          )}
        </BotMessage>,
      );
      if (state.hasVideo)
        blocks.push(<UserMessage key="v-a" text="🎙️ Recommendation submitted" at={state.attempt.completedAt ?? at} />);
    } else if (typing && status === "video") blocks.push(<TypingIndicator key="typing-v" />);

    if (status === "completed")
      blocks.push(
        <BotMessage key="done" at={state.attempt.completedAt}>
          <p>Thank you for completing the case! Your responses have been submitted.</p>
          <div className="mt-3 flex gap-2">
            <Link href={`/review/${attemptId}`} className="rounded-full bg-cr-blue px-4 py-1.5 text-[13px] font-semibold text-white hover:brightness-110">
              Open review mode
            </Link>
            <Link href="/dashboard" className="rounded-full px-4 py-1.5 text-[13px] font-medium text-cr-blue hover:bg-blue-50">
              Back to dashboard
            </Link>
          </div>
        </BotMessage>,
      );
  }

  const lightboxEx = lightbox ? exhibitsById.get(lightbox) : undefined;

  return (
    <div className="flex h-screen min-w-[1024px] overflow-hidden">
      <Sidebar exhibits={shownExhibits} onOpenExhibit={setLightbox} onSupport={() => setSupport(true)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar
          progress={progress}
          timeLabel={timeLabel}
          timeText={clock(timeMs)}
          urgent={(status === "in_progress" && caseRemaining < 5 * 60_000) || (status === "video" && prepRemaining < 30_000)}
          onRefresh={load}
          refreshing={refreshing}
          onSubmit={() => setConfirm(true)}
          submitDisabled={status !== "in_progress" && status !== "video"}
        />
        <main className="min-h-0 flex-1 p-5">
          <div className="mx-auto flex h-full max-w-[1040px] flex-col overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-black/5" {...guard}>
            <div className="cr-scroll flex-1 select-none space-y-4 overflow-y-auto px-6 py-6">
              {blocks}
              <div ref={bottomRef} />
            </div>
            {error && <div className="border-t border-red-100 bg-red-50 px-5 py-2 text-[13px] text-red-700">{error}</div>}
            <div className="border-t border-gray-100 px-5 pb-2 pt-3" data-tour="input">
              <div
                className={`flex items-end gap-2 rounded-[22px] border px-4 py-2 ${inputQ ? "border-gray-300 bg-white" : "border-gray-200 bg-gray-50"}`}
              >
                <textarea
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      send();
                    }
                  }}
                  disabled={!inputQ || busy}
                  rows={inputQ?.type === "text" ? 2 : 1}
                  placeholder="Enter Your Text"
                  className="max-h-32 min-h-[24px] flex-1 resize-none bg-transparent py-1 text-[14px] outline-none placeholder:text-gray-400 disabled:cursor-not-allowed"
                  inputMode={inputQ?.type === "numeric" ? "decimal" : "text"}
                />
                <button
                  onClick={send}
                  disabled={!canSend}
                  className="mb-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-cr-blue text-white hover:brightness-110 disabled:bg-gray-300"
                  aria-label="Send"
                  type="button"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
                    <path d="M5 12h14M13 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
              </div>
              <div className={`mt-1 pl-4 text-[11.5px] ${overLimit ? "text-red-600" : "text-gray-400"}`}>
                Word Count: {inputQ ? wc : 0}
                {inputQ?.type === "text" && inputQ.maxWords ? ` / ${inputQ.maxWords}` : ""}
              </div>
            </div>
          </div>
        </main>
      </div>

      <WelcomeModal open={status === "pending" && !touring} onTour={() => setTouring(true)} onSkip={() => start(false)} />
      {touring && <TourOverlay onDone={() => start(true)} />}
      <SupportModal open={support} onClose={() => setSupport(false)} />
      <Modal open={Boolean(lightboxEx)} onClose={() => setLightbox(null)} width={900}>
        {lightboxEx && (
          <div className="p-6 pt-12">
            <ExhibitCard exhibit={lightboxEx} />
          </div>
        )}
      </Modal>
      <ConfirmDialog
        open={confirm}
        title="Submit and end the test?"
        body={
          status === "in_progress" ? (
            <>
              Any unanswered questions{videoQ ? ", including the final recommendation," : ""} will be marked as not answered. This cannot be undone.
            </>
          ) : (
            <>You have not submitted your final recommendation yet. Submitting now ends the test without it.</>
          )
        }
        confirmLabel="Submit"
        onConfirm={submitTest}
        onCancel={() => setConfirm(false)}
        busy={busy}
      />
      {videoQ && status === "video" && (
        <FinalRecommendation
          open={recorderOpen}
          onClose={() => setRecorderOpen(false)}
          attemptId={attemptId}
          prompt={videoQ.prompt}
          speakSeconds={videoQ.recordSeconds}
          alreadyStarted={Boolean(state.attempt.recordingStartedAt) && !state.hasVideo}
          autoStart={autoStart}
          onSubmitted={() => {
            setTimeout(() => {
              setRecorderOpen(false);
              load();
            }, 1200);
          }}
        />
      )}
    </div>
  );
}
