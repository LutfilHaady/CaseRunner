// Pure state machine for a live case. The server holds the attempt and only ever sends publicView(),
// so exhibits, answers and the interviewer guide stay hidden until earned.
import { gradeNumeric } from "../grading.ts";
import { matchStrength } from "./match.ts";
import {
  PAPER_MIN_SEC,
  QUIET_WORD_LIMIT,
  STAGES,
  type LiveAttempt,
  type LiveCase,
  type LiveQuestion,
  type Pacing,
  type Recording,
  type Stage,
} from "./types.ts";

export type Action =
  | { type: "next"; from: Stage }
  | { type: "clarify"; text: string }
  | { type: "request"; text: string }
  | { type: "nudge" }
  | { type: "answer"; questionId: string; raw: string }
  | { type: "recording"; key: string; recording: Omit<Recording, "at"> }
  | { type: "typed"; key: string; text: string }
  | { type: "score"; dim: string; value: number; who: "self" | "partner" }
  | { type: "notes"; text: string };

export type Result = { ok: true } | { ok: false; error: string };

const ok: Result = { ok: true };
const fail = (error: string): Result => ({ ok: false, error });

export function newLiveAttempt(id: string, userId: string, caseId: string, pacing: Pacing, now = Date.now(), quiet = false): LiveAttempt {
  const t = new Date(now).toISOString();
  return {
    id, userId, caseId, pacing, createdAt: t, completedAt: null, stage: "prompt",
    stageLog: [{ stage: "prompt", enteredAt: t, leftAt: null }],
    clarifications: [], requests: [], nudges: [], answers: {}, recordings: {}, selfScores: {}, partnerScores: {}, notes: "", quiet, typed: {},
  };
}

/** Keys for the answers that are spoken (or typed in quiet mode). */
const answerKeys = (c: LiveCase) => ["structure", "synthesis", ...c.questions.filter((q) => q.stage === "brainstorm").map((q) => `brainstorm:${q.id}`)];

/** Cut after `max` words, keeping line breaks. */
const capWords = (s: string, max: number) => s.match(new RegExp(`^\\s*(?:\\S+\\s*){0,${max}}`))![0].trim();

const mathQs = (c: LiveCase) => c.questions.filter((q) => q.stage === "math");

/** Math questions the interviewer has put to the candidate so far. */
export function askedQuestions(c: LiveCase, a: LiveAttempt): LiveQuestion[] {
  const qs = mathQs(c);
  if (a.pacing === "directive") {
    const next = qs.findIndex((q) => !a.answers[q.id]);
    return next < 0 ? qs : qs.slice(0, next + 1);
  }
  const open = unlockedIds(c, a);
  return qs.filter((q) => a.answers[q.id] || !q.afterExhibit || open.includes(q.afterExhibit));
}

/** Exhibit ids in the order they were handed over. */
export function unlockedIds(c: LiveCase, a: LiveAttempt): string[] {
  const ids = a.requests.flatMap((r) => r.exhibitIds);
  if (a.pacing === "directive" && STAGES.indexOf(a.stage) >= STAGES.indexOf("analysis")) {
    const qs = mathQs(c);
    const next = qs.findIndex((q) => !a.answers[q.id]);
    for (const q of next < 0 ? qs : qs.slice(0, next + 1)) if (q.afterExhibit) ids.push(q.afterExhibit);
  }
  return [...new Set(ids)];
}

export function applyAction(c: LiveCase, a: LiveAttempt, act: Action, now = Date.now()): Result {
  const at = new Date(now).toISOString();
  const done = a.stage === "done";
  switch (act.type) {
    case "next": {
      if (done || act.from !== a.stage) return fail("That stage has already ended.");
      const log = a.stageLog[a.stageLog.length - 1];
      // The paper stage may have been entered "now"; compare against the later of the two clocks.
      if (a.stage === "structure_paper" && now - Date.parse(log.enteredAt) < PAPER_MIN_SEC * 1000 - 500)
        return fail(`Keep writing: at least ${PAPER_MIN_SEC} seconds on paper.`);
      const next = STAGES[STAGES.indexOf(a.stage) + 1];
      log.leftAt = at;
      a.stage = next;
      if (next === "done") a.completedAt = at;
      else a.stageLog.push({ stage: next, enteredAt: at, leftAt: null });
      return ok;
    }
    case "clarify": {
      const q = act.text.trim().slice(0, 300);
      if (a.stage !== "clarify" && a.stage !== "analysis") return fail("Clarifying questions are closed.");
      if (!q) return fail("Type your question first.");
      const best = c.clarifications
        .map((x) => ({ x, n: matchStrength(q, x.triggers) }))
        .filter((m) => m.n > 0)
        .sort((m, n) => n.n - m.n)[0];
      a.clarifications.push({ q, answer: best?.x.answer ?? null, at });
      return ok;
    }
    case "request": {
      const q = act.text.trim().slice(0, 300);
      if (a.stage !== "analysis") return fail("Data requests are only open during analysis.");
      if (!q) return fail("Say what data you want.");
      const exhibitIds = c.exhibits.filter((e) => matchStrength(q, e.unlockTriggers) > 0).map((e) => e.id);
      a.requests.push({ q, exhibitIds, at });
      return ok;
    }
    case "nudge": {
      if (done) return fail("The case is over.");
      const text = c.interviewerGuide.nudges[a.nudges.length];
      if (!text) return fail("No more nudges for this case.");
      a.nudges.push({ text, stage: a.stage, at });
      return ok;
    }
    case "answer": {
      if (a.stage !== "analysis") return fail("Maths answers are only open during analysis.");
      const q = askedQuestions(c, a).find((x) => x.id === act.questionId);
      if (!q || q.answer === undefined) return fail("That question has not been asked.");
      if (a.answers[q.id]) return fail("Answers are final.");
      const raw = act.raw.trim().slice(0, 40);
      if (!raw) return fail("Enter a number.");
      const g = gradeNumeric(
        { id: q.id, type: "numeric", prompt: q.ask, answer: q.answer, unit: q.unit, unitScale: q.unitScale, tolerancePct: q.tolerance, expectedMinutes: 0, explanation: "" },
        raw,
      );
      a.answers[q.id] = { raw, correct: g.correct === true, summary: g.feedback.summary, at };
      return ok;
    }
    case "recording": {
      if (!answerKeys(c).includes(act.key)) return fail("Unknown recording.");
      if (a.recordings[act.key]) return fail("That answer is already recorded.");
      a.recordings[act.key] = { ...act.recording, transcript: act.recording.transcript.slice(0, 20000), at };
      return ok;
    }
    case "typed": {
      if (!a.quiet) return fail("Typed answers are only for quiet mode.");
      if (!answerKeys(c).includes(act.key)) return fail("Unknown answer.");
      const typed = (a.typed ??= {});
      if (act.key in typed) return fail("That answer is already submitted.");
      const text = act.text.slice(0, 5000).trim();
      typed[act.key] = act.key === "synthesis" ? capWords(text, QUIET_WORD_LIMIT) : text;
      return ok;
    }
    case "score": {
      if (!done) return fail("Score after the case.");
      if (!c.rubric.some((r) => r.dim === act.dim) || !Number.isFinite(act.value)) return fail("Unknown rubric line.");
      const target = act.who === "partner" ? a.partnerScores : a.selfScores;
      target[act.dim] = Math.min(5, Math.max(1, Math.round(act.value)));
      return ok;
    }
    case "notes": {
      a.notes = act.text.slice(0, 5000);
      return ok;
    }
    default:
      return fail("Unknown action.");
  }
}

/** Rubric average as a percentage, minus the cost of each nudge. Null until something is scored. */
export function liveScore(a: LiveAttempt, penalty: number) {
  const v = Object.values(a.selfScores);
  if (!v.length) return null;
  return Math.max(0, Math.round((v.reduce((s, x) => s + x, 0) / (v.length * 5)) * 100) - a.nudges.length * penalty);
}

export function publicView(c: LiveCase, a: LiveAttempt) {
  const done = a.stage === "done";
  const exhibits = unlockedIds(c, a).flatMap((id) => {
    const e = c.exhibits.find((x) => x.id === id);
    return e ? [{ id: e.id, title: e.title, table: e.table, image: e.image }] : [];
  });
  const reached = (s: Stage) => STAGES.indexOf(a.stage) >= STAGES.indexOf(s);
  return {
    attempt: {
      ...a,
      answers: Object.fromEntries(
        Object.entries(a.answers).map(([k, v]) => [k, done ? v : { raw: v.raw, at: v.at }]),
      ) as Record<string, { raw: string; at: string; correct?: boolean; summary?: string }>,
    },
    case: { id: c.id, title: c.title, industry: c.industry, type: c.type, targetMinutes: c.targetMinutes, prompt: c.prompt },
    exhibits,
    questions: (reached("analysis") ? askedQuestions(c, a) : []).map((q) => ({ id: q.id, ask: q.ask, unit: q.unit })),
    mathLeft: mathQs(c).filter((q) => !a.answers[q.id]).length,
    brainstorm: reached("brainstorm")
      ? c.questions.filter((q) => q.stage === "brainstorm").map((q) => ({ id: q.id, ask: q.ask, timerSec: q.timerSec ?? 120 }))
      : [],
    synthesisSec: c.synthesis.timerSec,
    nudgesLeft: c.interviewerGuide.nudges.length - a.nudges.length,
    answers: Object.fromEntries(
      Object.entries(a.answers).map(([k, v]) => [k, done ? v : { raw: v.raw }]),
    ) as Record<string, { raw: string; correct?: boolean; summary?: string }>,
    debrief: done ? c : null,
    serverNow: Date.now(),
  };
}

export type LiveView = ReturnType<typeof publicView>;
