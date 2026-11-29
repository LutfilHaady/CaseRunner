import "server-only";
import { caseQuestions } from "./cases";
import { llmEnabled } from "./config";
import { gradeTextLLM, gradeVideoLLM } from "./llm";
import { store } from "./store";
import type { Answer, Attempt, CaseDef, ProctorEvent, Question, VideoQuestion, VideoRecording } from "./types";

export type ReviewRow = { question: Question; answer: Answer | null; weight: number };

export type ReviewData = {
  attempt: Attempt;
  c: CaseDef;
  rows: ReviewRow[];
  totalScore: number; // 0..100
  events: ProctorEvent[];
  video: VideoRecording | null;
  videoQuestion: VideoQuestion | null;
  llmEnabled: boolean;
};

const context = (c: CaseDef) => `${c.title}\n${c.intro}`;

export async function buildReview(attempt: Attempt, c: CaseDef): Promise<ReviewData> {
  const answers = await store.listAnswers(attempt.id);
  const byQ = new Map(answers.map((a) => [a.questionId, a]));

  // Upgrade heuristic text grades with LLM grades (lazily, once) when enabled
  if (llmEnabled) {
    for (const q of c.questions) {
      const a = byQ.get(q.id);
      if (q.type !== "text" || !a || a.response.type !== "text" || a.feedback?.source === "llm") continue;
      const g = await gradeTextLLM(q, a.response.text, context(c));
      if (g) {
        await store.updateAnswer(a.id, { score: g.score, feedback: g.feedback });
        Object.assign(a, { score: g.score, feedback: g.feedback });
      }
    }
  }

  let video = await store.getVideo(attempt.id);
  const vq = (c.questions.find((q) => q.type === "video") as VideoQuestion | undefined) ?? null;
  if (llmEnabled && video && vq && video.transcript && !video.feedback) {
    const fb = await gradeVideoLLM(vq, video.transcript, context(c));
    if (fb) {
      await store.updateVideo(video.id, { feedback: fb });
      video = { ...video, feedback: fb };
    }
  }

  const rows = caseQuestions(c).map((q) => ({ question: q as Question, answer: byQ.get(q.id) ?? null, weight: q.weight ?? 1 }));
  const wSum = rows.reduce((s, r) => s + r.weight, 0);
  const got = rows.reduce((s, r) => s + r.weight * (r.answer?.score ?? 0), 0);

  return {
    attempt,
    c,
    rows,
    totalScore: wSum ? Math.round((got / wSum) * 100) : 0,
    events: await store.listEvents(attempt.id),
    video,
    videoQuestion: vq,
    llmEnabled,
  };
}

export async function attemptSummary(attempt: Attempt) {
  const c = await store.getCase(attempt.caseId);
  if (!c || attempt.status !== "completed") return { title: c?.title ?? attempt.caseId, score: null as number | null };
  const answers = await store.listAnswers(attempt.id);
  const byQ = new Map(answers.map((a) => [a.questionId, a]));
  const qs = caseQuestions(c);
  const wSum = qs.reduce((s, q) => s + (q.weight ?? 1), 0);
  const got = qs.reduce((s, q) => s + (q.weight ?? 1) * (byQ.get(q.id)?.score ?? 0), 0);
  return { title: c.title, score: wSum ? Math.round((got / wSum) * 100) : 0 };
}
