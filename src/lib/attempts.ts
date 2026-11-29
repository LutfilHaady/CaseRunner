import "server-only";
import { randomUUID } from "crypto";
import { caseQuestions, sanitizeCase, videoQuestion } from "./cases";
import { DEADLINE_GRACE_SEC } from "./config";
import { gradeAnswer, validateResponse } from "./grading";
import { store } from "./store";
import type { Answer, Attempt, AttemptState, CaseDef, Response, User, VideoQuestion } from "./types";

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/** After prep ends, the candidate has this long to start speaking before the question is forfeited. */
const RECORD_START_WINDOW_SEC = 90;
/** After the speaking window starts, the written note must arrive within this window. */
const NOTE_WINDOW_SEC = 15 * 60;

const ms = (iso: string | null) => (iso ? new Date(iso).getTime() : 0);
const nowIso = () => new Date().toISOString();

export function caseDeadline(a: Attempt, c: CaseDef) {
  return a.startedAt ? ms(a.startedAt) + c.durationMinutes * 60_000 : null;
}
export function prepDeadline(a: Attempt, c: CaseDef) {
  const v = videoQuestion(c) as VideoQuestion | undefined;
  return a.videoPrepStartedAt && v ? ms(a.videoPrepStartedAt) + v.prepSeconds * 1000 : null;
}

export async function loadAttempt(id: string, user: User) {
  const attempt = await store.getAttempt(id);
  if (!attempt) throw new HttpError(404, "Attempt not found");
  if (attempt.userId !== user.id) throw new HttpError(403, "Not your attempt");
  const c = await store.getCase(attempt.caseId);
  if (!c) throw new HttpError(404, "Case not found");
  return { attempt, c };
}

export async function createAttempt(user: User, caseId: string) {
  const c = await store.getCase(caseId);
  if (!c) throw new HttpError(404, "Case not found");
  // Resume an unfinished attempt instead of creating duplicates
  const existing = (await store.listAttempts(user.id)).find((a) => a.caseId === caseId && a.status !== "completed");
  if (existing) return existing;
  const a: Attempt = {
    id: randomUUID(),
    userId: user.id,
    caseId,
    status: "pending",
    createdAt: nowIso(),
    startedAt: null,
    caseEndedAt: null,
    videoPrepStartedAt: null,
    recordingStartedAt: null,
    completedAt: null,
    tourTaken: false,
    endReason: null,
  };
  await store.createAttempt(a);
  return a;
}

async function markUnansweredSkipped(a: Attempt, c: CaseDef, at: string) {
  const answered = new Set((await store.listAnswers(a.id)).map((x) => x.questionId));
  for (const q of caseQuestions(c)) {
    if (answered.has(q.id)) continue;
    await store.insertAnswer({
      id: randomUUID(),
      attemptId: a.id,
      questionId: q.id,
      response: { type: "skipped" },
      submittedAt: at,
      timeSpentSec: 0,
      correct: false,
      score: 0,
      feedback: { source: "auto", summary: "Not answered." },
    });
  }
}

/** Move from the written case to the video question (or straight to completion if the case has none). */
async function endCasePhase(a: Attempt, c: CaseDef, reason: NonNullable<Attempt["endReason"]>, endedAt: string) {
  await markUnansweredSkipped(a, c, endedAt);
  const hasVideo = Boolean(videoQuestion(c));
  const patch: Partial<Attempt> = hasVideo
    ? { status: "video", caseEndedAt: endedAt, videoPrepStartedAt: nowIso(), endReason: reason }
    : { status: "completed", caseEndedAt: endedAt, completedAt: nowIso(), endReason: reason };
  return (await store.updateAttempt(a.id, patch, ["in_progress"])) ?? (await store.getAttempt(a.id))!;
}

/** Apply any time-based transitions the server owes (timer is authoritative on the server). */
export async function reconcile(a: Attempt, c: CaseDef): Promise<Attempt> {
  const now = Date.now();
  if (a.status === "in_progress") {
    const dl = caseDeadline(a, c)!;
    if (now > dl + DEADLINE_GRACE_SEC * 1000) return endCasePhase(a, c, "timeout", new Date(dl).toISOString());
  }
  if (a.status === "video") {
    const v = videoQuestion(c) as VideoQuestion;
    const pdl = prepDeadline(a, c)!;
    const video = await store.getVideo(a.id);
    const forfeit = a.recordingStartedAt
      ? !video && now > ms(a.recordingStartedAt) + (v.recordSeconds + NOTE_WINDOW_SEC) * 1000
      : now > pdl + RECORD_START_WINDOW_SEC * 1000;
    if (forfeit)
      return (await store.updateAttempt(a.id, { status: "completed", completedAt: nowIso() }, ["video"])) ?? (await store.getAttempt(a.id))!;
  }
  return a;
}

export async function getState(a: Attempt, c: CaseDef): Promise<AttemptState> {
  a = await reconcile(a, c);
  const answers = await store.listAnswers(a.id);
  return {
    attempt: a,
    case: sanitizeCase(c),
    answers: answers.map(({ questionId, response, submittedAt }) => ({ questionId, response, submittedAt })),
    serverNow: Date.now(),
    caseDeadline: caseDeadline(a, c),
    prepDeadline: prepDeadline(a, c),
    hasVideo: Boolean(await store.getVideo(a.id)),
  };
}

export async function startAttempt(a: Attempt, tourTaken: boolean) {
  if (a.status !== "pending") return a;
  return (await store.updateAttempt(a.id, { status: "in_progress", startedAt: nowIso(), tourTaken }, ["pending"])) ?? a;
}

export async function submitAnswer(a: Attempt, c: CaseDef, questionId: string, response: Response) {
  a = await reconcile(a, c);
  if (a.status !== "in_progress") throw new HttpError(409, "The case section is closed.");
  const qs = caseQuestions(c);
  const answers = await store.listAnswers(a.id);
  const answered = new Set(answers.map((x) => x.questionId));
  const next = qs.find((q) => !answered.has(q.id));
  if (!next) throw new HttpError(409, "All questions already answered.");
  if (next.id !== questionId) throw new HttpError(409, "Answers must be submitted in order and cannot be changed.");
  const q = c.questions.find((x) => x.id === questionId)!;
  const err = validateResponse(q, response);
  if (err) throw new HttpError(400, err);

  const submittedAt = nowIso();
  const prevAt = answers.length ? answers[answers.length - 1].submittedAt : a.startedAt!;
  const g = gradeAnswer(q, response);
  const ans: Answer = {
    id: randomUUID(),
    attemptId: a.id,
    questionId,
    response,
    submittedAt,
    timeSpentSec: Math.max(0, Math.round((ms(submittedAt) - ms(prevAt)) / 1000)),
    correct: g.correct,
    score: g.score,
    feedback: g.feedback,
  };
  if (!(await store.insertAnswer(ans))) throw new HttpError(409, "This question was already answered.");
  if (answered.size + 1 >= qs.length) a = await endCasePhase(a, c, "finished", submittedAt);
  return a;
}

export async function submitTest(a: Attempt, c: CaseDef) {
  a = await reconcile(a, c);
  if (a.status === "completed") return a;
  const at = nowIso();
  if (a.status === "in_progress" || a.status === "pending") {
    if (a.status === "pending") a = (await store.updateAttempt(a.id, { status: "in_progress", startedAt: at })) ?? a;
    await markUnansweredSkipped(a, c, at);
  }
  return (
    (await store.updateAttempt(
      a.id,
      { status: "completed", completedAt: at, caseEndedAt: a.caseEndedAt ?? at, endReason: a.endReason ?? "submitted" },
      ["in_progress", "video"],
    )) ?? (await store.getAttempt(a.id))!
  );
}

export async function startRecording(a: Attempt, c: CaseDef) {
  a = await reconcile(a, c);
  if (a.status !== "video") throw new HttpError(409, "The video question is closed.");
  if (a.recordingStartedAt) throw new HttpError(409, "You have already used your single attempt.");
  const updated = await store.updateAttempt(a.id, { recordingStartedAt: nowIso() }, ["video"]);
  if (!updated || updated.recordingStartedAt === null) throw new HttpError(409, "Could not start.");
  return updated;
}

/**
 * Save the final spoken recommendation. Nothing is recorded: the candidate speaks out loud during
 * the 60-second window, then writes a short note of what they said (used for review / AI feedback).
 */
export async function saveFinal(a: Attempt, c: CaseDef, durationSec: number, transcript: string | null) {
  a = await reconcile(a, c);
  if (a.status !== "video" || !a.recordingStartedAt) throw new HttpError(409, "The speaking window has not started.");
  if (await store.getVideo(a.id)) throw new HttpError(409, "Your recommendation was already submitted.");
  const v = videoQuestion(c) as VideoQuestion;
  await store.insertVideo({
    id: randomUUID(),
    attemptId: a.id,
    storagePath: "",
    mimeType: "text/plain",
    durationSec: Math.min(v.recordSeconds, Math.max(0, durationSec)),
    transcript: transcript?.trim() || null,
    feedback: null,
    createdAt: nowIso(),
  });
  return (await store.updateAttempt(a.id, { status: "completed", completedAt: nowIso() }, ["video"])) ?? a;
}
