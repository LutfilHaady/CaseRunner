import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_SERVICE_ROLE_KEY, SUPABASE_URL } from "../config";
import type { Answer, Attempt, CaseDef, Exhibit, ProctorEvent, Question, VideoRecording } from "../types";
import type { Doc, Store } from "./types";

// Server-only store backed by Supabase Postgres, using the service-role key.
// The browser never queries these tables directly (RLS is enabled with no policies),
// so correct answers can't leak to the client.

let client: SupabaseClient | null = null;
function db() {
  if (!client)
    client = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
  return client;
}

function check<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

// ---------- mapping ----------

type CaseRow = {
  id: string;
  title: string;
  client: string;
  industry: string;
  summary: string;
  difficulty: CaseDef["difficulty"];
  duration_minutes: number;
  kind: string | null;
  intro: string;
  intro_exhibit_ids: string[];
};
type ExhibitRow = { id: string; case_id: string; position: number; title: string; kind: string; data: Record<string, unknown> };
type QuestionRow = {
  id: string;
  case_id: string;
  position: number;
  type: string;
  prompt: string;
  preamble: string | null;
  exhibit_ids: string[];
  expected_minutes: number;
  weight: number;
  config: Record<string, unknown>;
  answer: unknown;
  explanation: string;
};

function assembleCase(c: CaseRow, ex: ExhibitRow[], qs: QuestionRow[]): CaseDef {
  return {
    id: c.id,
    title: c.title,
    client: c.client,
    industry: c.industry,
    summary: c.summary,
    difficulty: c.difficulty,
    durationMinutes: c.duration_minutes,
    kind: c.kind === "drill" ? "drill" : "case",
    intro: c.intro,
    introExhibitIds: c.intro_exhibit_ids ?? [],
    exhibits: ex
      .filter((e) => e.case_id === c.id)
      .sort((a, b) => a.position - b.position)
      .map((e) => ({ id: e.id, title: e.title, kind: e.kind, ...e.data }) as Exhibit),
    questions: qs
      .filter((q) => q.case_id === c.id)
      .sort((a, b) => a.position - b.position)
      .map(
        (q) =>
          ({
            id: q.id,
            type: q.type,
            prompt: q.prompt,
            ...(q.preamble ? { preamble: q.preamble } : {}),
            exhibitIds: q.exhibit_ids ?? [],
            expectedMinutes: Number(q.expected_minutes),
            weight: Number(q.weight),
            explanation: q.explanation,
            ...(q.answer !== null && q.answer !== undefined ? { answer: q.answer } : {}),
            ...q.config,
          }) as Question,
      ),
  };
}

const attemptFromRow = (r: Record<string, unknown>): Attempt => ({
  id: r.id as string,
  userId: r.user_id as string,
  caseId: r.case_id as string,
  status: r.status as Attempt["status"],
  createdAt: r.created_at as string,
  startedAt: (r.started_at as string) ?? null,
  caseEndedAt: (r.case_ended_at as string) ?? null,
  videoPrepStartedAt: (r.video_prep_started_at as string) ?? null,
  recordingStartedAt: (r.recording_started_at as string) ?? null,
  completedAt: (r.completed_at as string) ?? null,
  tourTaken: Boolean(r.tour_taken),
  endReason: (r.end_reason as Attempt["endReason"]) ?? null,
});

const ATTEMPT_COLS: Record<keyof Attempt, string> = {
  id: "id",
  userId: "user_id",
  caseId: "case_id",
  status: "status",
  createdAt: "created_at",
  startedAt: "started_at",
  caseEndedAt: "case_ended_at",
  videoPrepStartedAt: "video_prep_started_at",
  recordingStartedAt: "recording_started_at",
  completedAt: "completed_at",
  tourTaken: "tour_taken",
  endReason: "end_reason",
};

function toRow<T extends object>(obj: Partial<T>, cols: Record<keyof T, string>) {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) if (v !== undefined) out[cols[k as keyof T]] = v;
  return out;
}

const ANSWER_COLS: Record<keyof Answer, string> = {
  id: "id",
  attemptId: "attempt_id",
  questionId: "question_id",
  response: "response",
  submittedAt: "submitted_at",
  timeSpentSec: "time_spent_sec",
  correct: "correct",
  score: "score",
  feedback: "feedback",
};
const answerFromRow = (r: Record<string, unknown>): Answer => ({
  id: r.id as string,
  attemptId: r.attempt_id as string,
  questionId: r.question_id as string,
  response: r.response as Answer["response"],
  submittedAt: r.submitted_at as string,
  timeSpentSec: Number(r.time_spent_sec),
  correct: (r.correct as boolean | null) ?? null,
  score: Number(r.score),
  feedback: (r.feedback as Answer["feedback"]) ?? null,
});

const VIDEO_COLS: Record<keyof VideoRecording, string> = {
  id: "id",
  attemptId: "attempt_id",
  storagePath: "storage_path",
  mimeType: "mime_type",
  durationSec: "duration_sec",
  transcript: "transcript",
  feedback: "feedback",
  createdAt: "created_at",
};
const videoFromRow = (r: Record<string, unknown>): VideoRecording => ({
  id: r.id as string,
  attemptId: r.attempt_id as string,
  storagePath: r.storage_path as string,
  mimeType: r.mime_type as string,
  durationSec: Number(r.duration_sec),
  transcript: (r.transcript as string) ?? null,
  feedback: (r.feedback as VideoRecording["feedback"]) ?? null,
  createdAt: r.created_at as string,
});

const QUESTION_BASE_KEYS = new Set(["id", "type", "prompt", "preamble", "exhibitIds", "expectedMinutes", "weight", "explanation", "answer"]);

// ---------- store ----------

export const supabaseStore: Store = {
  async listDocs<T extends Doc>(kind: string, userId: string) {
    const rows = check(await db().from("documents").select("data").eq("kind", kind).eq("user_id", userId).order("created_at"));
    return (rows as { data: T }[]).map((r) => r.data);
  },
  async getDoc<T extends Doc>(kind: string, id: string) {
    const row = check(await db().from("documents").select("data").eq("kind", kind).eq("id", id).maybeSingle());
    return (row as { data: T } | null)?.data ?? null;
  },
  async putDoc(kind, doc) {
    check(await db().from("documents").upsert({ kind, id: doc.id, user_id: doc.userId, data: doc }));
  },
  async deleteDoc(kind, id) {
    check(await db().from("documents").delete().eq("kind", kind).eq("id", id));
  },
  async updateDoc<T extends Doc>(kind: string, id: string, fn: (doc: T) => void) {
    const doc = await this.getDoc<T>(kind, id);
    if (!doc) return null;
    fn(doc);
    await this.putDoc(kind, doc);
    return doc;
  },

  async listCases() {
    const [cases, ex, qs] = await Promise.all([
      db().from("cases").select("*").order("created_at"),
      db().from("exhibits").select("*"),
      db().from("questions").select("*"),
    ]);
    return check(cases).map((c: CaseRow) => assembleCase(c, check(ex), check(qs)));
  },
  async getCase(id) {
    const c = check(await db().from("cases").select("*").eq("id", id).maybeSingle());
    if (!c) return null;
    const [ex, qs] = await Promise.all([
      db().from("exhibits").select("*").eq("case_id", id),
      db().from("questions").select("*").eq("case_id", id),
    ]);
    return assembleCase(c, check(ex), check(qs));
  },
  async upsertCase(c) {
    check(
      await db().from("cases").upsert({
        id: c.id,
        title: c.title,
        client: c.client,
        industry: c.industry,
        summary: c.summary ?? "",
        difficulty: c.difficulty ?? "Medium",
        duration_minutes: c.durationMinutes,
        kind: c.kind ?? "case",
        intro: c.intro,
        intro_exhibit_ids: c.introExhibitIds ?? [],
        updated_at: new Date().toISOString(),
      }),
    );
    // Replace children wholesale
    check(await db().from("exhibits").delete().eq("case_id", c.id));
    check(await db().from("questions").delete().eq("case_id", c.id));
    if (c.exhibits.length)
      check(
        await db()
          .from("exhibits")
          .insert(
            c.exhibits.map((e, i) => {
              const { id, title, kind, ...data } = e;
              return { id, case_id: c.id, position: i, title, kind, data };
            }),
          ),
      );
    check(
      await db()
        .from("questions")
        .insert(
          c.questions.map((q, i) => {
            const config: Record<string, unknown> = {};
            for (const [k, v] of Object.entries(q)) if (!QUESTION_BASE_KEYS.has(k)) config[k] = v;
            return {
              id: q.id,
              case_id: c.id,
              position: i,
              type: q.type,
              prompt: q.prompt,
              preamble: q.preamble ?? null,
              exhibit_ids: q.exhibitIds ?? [],
              expected_minutes: q.expectedMinutes,
              weight: q.weight ?? 1,
              config,
              answer: "answer" in q ? q.answer : null,
              explanation: q.explanation ?? "",
            };
          }),
        ),
    );
  },
  async deleteCase(id) {
    check(await db().from("cases").delete().eq("id", id));
  },

  async createAttempt(a) {
    check(await db().from("attempts").insert(toRow(a, ATTEMPT_COLS)));
  },
  async getAttempt(id) {
    const r = check(await db().from("attempts").select("*").eq("id", id).maybeSingle());
    return r ? attemptFromRow(r) : null;
  },
  async updateAttempt(id, patch, ifStatus) {
    let q = db().from("attempts").update(toRow(patch, ATTEMPT_COLS)).eq("id", id);
    if (ifStatus) q = q.in("status", ifStatus);
    const rows = check(await q.select());
    return rows && rows[0] ? attemptFromRow(rows[0]) : null;
  },
  async listAttempts(userId) {
    const rows = check(await db().from("attempts").select("*").eq("user_id", userId).order("created_at", { ascending: false }));
    return rows.map(attemptFromRow);
  },

  async listAnswers(attemptId) {
    const rows = check(await db().from("answers").select("*").eq("attempt_id", attemptId).order("submitted_at"));
    return rows.map(answerFromRow);
  },
  async insertAnswer(a) {
    const res = await db().from("answers").insert(toRow(a, ANSWER_COLS));
    if (res.error) {
      if (res.error.code === "23505") return false; // unique violation: already answered
      throw new Error(res.error.message);
    }
    return true;
  },
  async updateAnswer(id, patch) {
    check(await db().from("answers").update(toRow(patch, ANSWER_COLS)).eq("id", id));
  },

  async addEvent(e) {
    check(
      await db().from("proctor_events").insert({ id: e.id, attempt_id: e.attemptId, type: e.type, detail: e.detail, created_at: e.createdAt }),
    );
  },
  async listEvents(attemptId) {
    const rows = check(await db().from("proctor_events").select("*").eq("attempt_id", attemptId).order("created_at"));
    return rows.map((r: Record<string, unknown>) => ({
      id: r.id as string,
      attemptId: r.attempt_id as string,
      type: r.type as ProctorEvent["type"],
      detail: (r.detail as string) ?? null,
      createdAt: r.created_at as string,
    }));
  },

  async insertVideo(v) {
    const res = await db().from("video_recordings").insert(toRow(v, VIDEO_COLS));
    if (res.error) {
      if (res.error.code === "23505") return false;
      throw new Error(res.error.message);
    }
    return true;
  },
  async getVideo(attemptId) {
    const r = check(await db().from("video_recordings").select("*").eq("attempt_id", attemptId).maybeSingle());
    return r ? videoFromRow(r) : null;
  },
  async updateVideo(id, patch) {
    check(await db().from("video_recordings").update(toRow(patch, VIDEO_COLS)).eq("id", id));
  },
};
