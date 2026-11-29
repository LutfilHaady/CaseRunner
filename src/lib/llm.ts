import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { LLM_MODEL, llmEnabled } from "./config";
import type { Feedback, TextQuestion, VideoFeedback, VideoQuestion } from "./types";

// Optional LLM grading (LLM_GRADING_ENABLED=true + ANTHROPIC_API_KEY). The app works without it.

let client: Anthropic | null = null;
const anthropic = () => (client ??= new Anthropic());

async function jsonCall<T>(system: string, user: string, schema: Record<string, unknown>): Promise<T | null> {
  if (!llmEnabled) return null;
  try {
    const res = await anthropic().beta.messages.create({
      model: LLM_MODEL,
      max_tokens: 4000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low", format: { type: "json_schema", schema } },
      system,
      messages: [{ role: "user", content: user }],
    });
    if (res.stop_reason === "refusal") return null;
    const text = res.content.map((b) => (b.type === "text" ? b.text : "")).join("");
    return JSON.parse(text) as T;
  } catch (err) {
    if (err instanceof Anthropic.APIError) console.error(`LLM grading failed (${err.status}): ${err.message}`);
    else console.error("LLM grading failed:", err);
    return null;
  }
}

const GRADER_SYSTEM =
  "You grade answers in a management-consulting case practice tool. Be concise, specific and fair. " +
  "Judge reasoning quality and numerical correctness against the model answer; do not penalise wording differences.";

export async function gradeTextLLM(q: TextQuestion, answer: string, caseContext: string): Promise<{ score: number; feedback: Feedback } | null> {
  const out = await jsonCall<{ score: number; feedback: string }>(
    GRADER_SYSTEM,
    `Case context:\n${caseContext}\n\nQuestion:\n${q.prompt}\n\nModel answer:\n${q.modelAnswer}\n\nCandidate answer:\n${answer}\n\n` +
      "Return a score from 0 to 1 and 1-2 sentences of feedback addressed to the candidate.",
    {
      type: "object",
      properties: { score: { type: "number" }, feedback: { type: "string" } },
      required: ["score", "feedback"],
      additionalProperties: false,
    },
  );
  if (!out) return null;
  return { score: Math.max(0, Math.min(1, out.score)), feedback: { source: "llm", summary: out.feedback } };
}

const check = {
  type: "object",
  properties: { ok: { type: "boolean" }, note: { type: "string" } },
  required: ["ok", "note"],
  additionalProperties: false,
};

export async function gradeVideoLLM(q: VideoQuestion, transcript: string, caseContext: string): Promise<VideoFeedback | null> {
  return jsonCall<VideoFeedback>(
    GRADER_SYSTEM,
    `Case context:\n${caseContext}\n\nThe candidate gave a 60-second spoken recommendation, then wrote brief notes of what they said.\nPrompt: ${q.prompt}\n\n` +
      `Model answer:\n${q.modelAnswer}\n\nCandidate notes of what they said (may be terse or bullet points):\n${transcript}\n\n` +
      "Assess the structure: (1) answer-first: does it open with a clear recommendation? (2) 2-3 supporting points with numbers? " +
      "(3) names the key risk AND a concrete next step? Give an overall 2-3 sentence comment and a score from 0 to 1.",
    {
      type: "object",
      properties: {
        overall: { type: "string" },
        answerFirst: check,
        supportingPoints: check,
        riskAndNextStep: check,
        score: { type: "number" },
      },
      required: ["overall", "answerFirst", "supportingPoints", "riskAndNextStep", "score"],
      additionalProperties: false,
    },
  );
}
