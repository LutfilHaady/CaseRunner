import velora from "@/data/cases/velora-ebikes.json";
import clearflow from "@/data/cases/clearflow-filters.json";
import skylark from "@/data/cases/skylark-route.json";
import kopico from "@/data/cases/kopico-rtd.json";
import peakwell from "@/data/cases/peakwell-acquisition.json";
import kinetix from "@/data/cases/kinetix-growth.json";
import lumo from "@/data/cases/lumo-cinemas.json";
import parcelo from "@/data/cases/parcelo-lockers.json";
import arcadia from "@/data/cases/arcadia-pharmacy.json";
import ledgerly from "@/data/cases/ledgerly-growth.json";
import drill1 from "@/data/cases/drill-1-fundamentals.json";
import drill2 from "@/data/cases/drill-2-multistep.json";
import drill3 from "@/data/cases/drill-3-exhibit.json";
import type { CaseDef, PublicCase, PublicQuestion, Question } from "./types";

export const SEED_CASES: CaseDef[] = [velora, clearflow, skylark, kopico, peakwell, kinetix, lumo, parcelo, arcadia, ledgerly, drill1, drill2, drill3] as unknown as CaseDef[]

export const isDrill = (c: Pick<CaseDef, "kind">) => c.kind === "drill";;

/** Strip answers, explanations and grading hints before sending to the test UI. */
export function sanitizeQuestion(q: Question): PublicQuestion {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { explanation, ...rest } = q;
  const r = rest as Record<string, unknown>;
  delete r.answer;
  delete r.tolerancePct;
  delete r.toleranceAbs;
  delete r.keywords;
  delete r.modelAnswer;
  return r as unknown as PublicQuestion;
}

export function sanitizeCase(c: CaseDef): PublicCase {
  return { ...c, questions: c.questions.map(sanitizeQuestion) };
}

export function caseQuestions<T extends { type: string }>(c: { questions: T[] }): T[] {
  return c.questions.filter((q) => q.type !== "video");
}

export function videoQuestion<T extends { type: string }>(c: { questions: T[] }): T | undefined {
  return c.questions.find((q) => q.type === "video");
}

const TYPES = ["mcq", "multi", "rank", "select_rank", "numeric", "text", "video"];
const EXHIBIT_KINDS = ["table", "bar", "line", "text"];

/** Validate a case definition (admin upload). Returns a list of human-readable errors. */
export function validateCase(input: unknown): string[] {
  const errs: string[] = [];
  const c = input as Partial<CaseDef>;
  if (!c || typeof c !== "object") return ["Case must be a JSON object"];
  for (const k of ["id", "title", "client", "industry", "intro"] as const) {
    if (typeof c[k] !== "string" || !(c[k] as string).trim()) errs.push(`Missing string field "${k}"`);
  }
  if (c.id && !/^[a-z0-9-]+$/.test(c.id)) errs.push(`"id" must be lowercase letters, digits and dashes`);
  if (typeof c.durationMinutes !== "number" || c.durationMinutes <= 0)
    errs.push(`"durationMinutes" must be a positive number`);
  const exIds = new Set<string>();
  if (!Array.isArray(c.exhibits)) errs.push(`"exhibits" must be an array`);
  else
    c.exhibits.forEach((e, i) => {
      if (!e.id) errs.push(`exhibits[${i}] missing id`);
      if (exIds.has(e.id)) errs.push(`Duplicate exhibit id "${e.id}"`);
      exIds.add(e.id);
      if (!EXHIBIT_KINDS.includes(e.kind)) errs.push(`exhibits[${i}] kind must be one of ${EXHIBIT_KINDS.join(", ")}`);
      if (e.kind === "table" && (!Array.isArray(e.columns) || !Array.isArray(e.rows)))
        errs.push(`exhibits[${i}] table needs columns and rows`);
      if ((e.kind === "bar" || e.kind === "line") && (!Array.isArray(e.categories) || !Array.isArray(e.series)))
        errs.push(`exhibits[${i}] chart needs categories and series`);
    });
  (c.introExhibitIds ?? []).forEach((id) => {
    if (!exIds.has(id)) errs.push(`introExhibitIds references unknown exhibit "${id}"`);
  });
  if (!Array.isArray(c.questions) || c.questions.length === 0) {
    errs.push(`"questions" must be a non-empty array`);
    return errs;
  }
  const qIds = new Set<string>();
  const qsList = c.questions;
  qsList.forEach((q, i) => {
    const p = `questions[${i}]`;
    if (!q.id) errs.push(`${p} missing id`);
    if (qIds.has(q.id)) errs.push(`Duplicate question id "${q.id}"`);
    qIds.add(q.id);
    if (!TYPES.includes(q.type)) errs.push(`${p} type must be one of ${TYPES.join(", ")}`);
    if (typeof q.prompt !== "string" || !q.prompt) errs.push(`${p} missing prompt`);
    if (typeof q.expectedMinutes !== "number") errs.push(`${p} missing expectedMinutes`);
    (q.exhibitIds ?? []).forEach((id) => {
      if (!exIds.has(id)) errs.push(`${p} references unknown exhibit "${id}"`);
    });
    const opts = (q as { options?: unknown }).options;
    const needsOptions = ["mcq", "multi", "rank", "select_rank"].includes(q.type);
    if (needsOptions && (!Array.isArray(opts) || opts.length < 2)) errs.push(`${p} needs at least 2 options`);
    const n = Array.isArray(opts) ? opts.length : 0;
    const inRange = (x: unknown) => typeof x === "number" && x >= 0 && x < n;
    switch (q.type) {
      case "mcq":
        if (!inRange(q.answer)) errs.push(`${p} answer must be an option index`);
        break;
      case "multi":
      case "select_rank":
        if (!Array.isArray(q.answer) || !q.answer.every(inRange)) errs.push(`${p} answer must be option indexes`);
        else if (q.answer.length !== q.selectCount) errs.push(`${p} answer length must equal selectCount`);
        break;
      case "rank":
        if (!Array.isArray(q.answer) || q.answer.length !== n || new Set(q.answer).size !== n)
          errs.push(`${p} answer must be a permutation of all option indexes`);
        break;
      case "numeric":
        if (typeof q.answer !== "number") errs.push(`${p} answer must be a number`);
        break;
      case "video":
        if (typeof q.prepSeconds !== "number" || typeof q.recordSeconds !== "number")
          errs.push(`${p} video needs prepSeconds and recordSeconds`);
        if (i !== qsList.length - 1) errs.push(`${p} the video question must be last`);
        break;
    }
  });
  return errs;
}
