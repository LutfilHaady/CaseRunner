import "server-only";
import { promises as fs } from "fs";
import path from "path";
import { caseQuestions } from "./cases";
import { formatCorrect, formatResponse, mins } from "./format";
import type { Store } from "./store/types";
import type { Answer, CaseDef, Exhibit, Question } from "./types";

/**
 * Writes a Markdown review of a finished attempt to answer-exports/ (or EXPORT_DIR),
 * so the folder can be attached to a Claude chat for feedback. One file per attempt,
 * overwritten if the attempt changes later (e.g. recommendation notes edited in review).
 */
export const EXPORT_DIR = process.env.EXPORT_DIR || path.join(process.cwd(), "answer-exports");

const TYPE_LABEL: Record<string, string> = {
  mcq: "multiple choice",
  multi: "multiple select",
  rank: "ranking",
  select_rank: "select and rank",
  numeric: "numeric",
  text: "short written answer",
};

const cell = (v: unknown) => String(v ?? "").replace(/\|/g, "\\|").replace(/\n/g, " ");
const table = (cols: string[], rows: unknown[][]) =>
  [`| ${cols.map(cell).join(" | ")} |`, `| ${cols.map(() => "---").join(" | ")} |`, ...rows.map((r) => `| ${r.map(cell).join(" | ")} |`)].join("\n");
const quote = (s: string) => s.split("\n").map((l) => `> ${l}`).join("\n");

function exhibitMd(e: Exhibit) {
  const out = [`### ${e.title}`];
  if (e.kind === "table") out.push(table(e.columns, e.rows));
  else if (e.kind === "bar" || e.kind === "line")
    out.push(
      `(${e.kind} chart${e.unit ? `, unit: ${e.unit}` : ""})`,
      table(["Series", ...e.categories], e.series.map((s) => [s.name, ...s.values])),
      ...(e.kind === "line" && e.reference ? [`Reference line: ${e.reference.label} = ${e.reference.value}`] : []),
    );
  else out.push(e.body);
  if (e.note) out.push(`_Note: ${e.note}_`);
  return out.join("\n\n");
}

function verdict(a: Answer | undefined) {
  if (!a || a.response.type === "skipped") return "⏭️ Not answered";
  if (a.correct === true) return "✅ Correct";
  if (a.correct === false && a.score === 0) return "❌ Wrong";
  return `🟡 Partial (${Math.round(a.score * 100)}%)`;
}

export async function exportAttempt(store: Store, attemptId: string) {
  const attempt = await store.getAttempt(attemptId);
  if (!attempt || attempt.status !== "completed") return null;
  const c = (await store.getCase(attempt.caseId)) as CaseDef | null;
  if (!c) return null;
  const [answers, events, video] = await Promise.all([
    store.listAnswers(attempt.id),
    store.listEvents(attempt.id),
    store.getVideo(attempt.id),
  ]);
  const byQ = new Map(answers.map((a) => [a.questionId, a]));
  const qs = caseQuestions(c) as Question[];
  const wSum = qs.reduce((s, q) => s + (q.weight ?? 1), 0);
  const got = qs.reduce((s, q) => s + (q.weight ?? 1) * (byQ.get(q.id)?.score ?? 0), 0);
  const score = wSum ? Math.round((got / wSum) * 100) : 0;
  const started = attempt.startedAt ? new Date(attempt.startedAt) : new Date(attempt.createdAt);
  const usedSec =
    attempt.startedAt && attempt.caseEndedAt ? (new Date(attempt.caseEndedAt).getTime() - started.getTime()) / 1000 : null;
  const exById = new Map(c.exhibits.map((e) => [e.id, e]));

  const md: string[] = [
    `# ${c.title}: attempt review`,
    "",
    `- **Type:** ${c.kind === "drill" ? "Maths drill" : "Full case"}`,
    `- **Taken:** ${started.toLocaleString("en-SG", { dateStyle: "medium", timeStyle: "short" })}`,
    `- **Time used:** ${usedSec !== null ? mins(usedSec) : "n/a"} of ${c.durationMinutes} min (ended: ${attempt.endReason ?? "n/a"})`,
    `- **Auto-graded score:** ${score}% (written answers are scored by a keyword heuristic, so treat those scores loosely)`,
    `- **Proctoring flags:** ${events.length ? events.map((e) => e.type).join(", ") : "none"}`,
    "",
    "## Case brief",
    "",
    c.intro,
  ];

  const shown = new Set<string>();
  const showExhibits = (ids: string[] | undefined) => {
    for (const id of ids ?? []) {
      const e = exById.get(id);
      if (e && !shown.has(id)) {
        shown.add(id);
        md.push("", exhibitMd(e));
      }
    }
  };
  showExhibits(c.introExhibitIds);

  md.push("", "## Questions");
  qs.forEach((q, i) => {
    const a = byQ.get(q.id);
    showExhibits(q.exhibitIds);
    md.push(
      "",
      `### Q${i + 1} (${TYPE_LABEL[q.type] ?? q.type}): ${verdict(a)}`,
      "",
      `Time taken: ${a && a.response.type !== "skipped" ? mins(a.timeSpentSec) : "n/a"} (budget ${q.expectedMinutes} min)`,
    );
    if (q.preamble) md.push("", `_Context: ${q.preamble}_`);
    md.push("", `**Question:** ${q.prompt}`);
    if ("options" in q && q.options) md.push("", "**Options:**", ...q.options.map((o) => `- ${o}`));
    md.push("", "**My answer:**", "", quote(a ? formatResponse(q, a.response) : "(not answered)"));
    md.push("", q.type === "text" ? "**Model answer:**" : "**Correct answer:**", "", quote(formatCorrect(q)));
    if (a?.feedback?.summary && q.type !== "text") md.push("", `**Grader:** ${a.feedback.summary}`);
    md.push("", `**Worked solution:** ${q.explanation}`);
  });

  const vq = c.questions.find((q) => q.type === "video");
  if (vq && vq.type === "video") {
    md.push("", "## Final spoken recommendation (not scored)", "", `**Prompt:** ${vq.prompt}`, "");
    if (video) {
      md.push(
        `Spoke for ${mins(video.durationSec)} of ${vq.recordSeconds}s.`,
        "",
        "**My notes on what I said:**",
        "",
        quote(video.transcript?.trim() || "(no notes written)"),
      );
    } else md.push("_No recommendation was submitted._");
    md.push("", "**Model answer:**", "", quote(vq.modelAnswer));
  }

  await fs.mkdir(EXPORT_DIR, { recursive: true });
  await ensurePrompt();
  const pad = (x: number) => String(x).padStart(2, "0");
  const stamp = `${started.getFullYear()}-${pad(started.getMonth() + 1)}-${pad(started.getDate())}_${pad(started.getHours())}${pad(started.getMinutes())}`;
  const file = path.join(EXPORT_DIR, `${stamp}_${c.id}_${attempt.id.slice(0, 6)}.md`);
  await fs.writeFile(file, md.join("\n") + "\n", "utf8");
  return file;
}

const PROMPT = `# How to use this folder

Each file is one finished CaseRunner attempt (a practice case or maths drill) with the
case brief, exhibits, my answers, the correct answers, worked solutions and time taken.

Suggested prompt to paste into Claude with this folder attached:

> These are my practice attempts for the BCG online case assessment (no calculator allowed).
> Review them like a strict case coach:
> 1. For every wrong or partial answer, name the exact mistake (calculation slip, sign error,
>    misread exhibit, wrong formula, combined-% shortcut, structuring/judgement) and the fix.
> 2. Spot patterns across attempts. What keeps going wrong?
> 3. Flag questions where I went well over the time budget.
> 4. Critique my written answers and recommendation notes on: answer first, 2–3 quantified
>    points, one risk, one next step.
> 5. Finish with my top 3 priorities for the next practice session.
`;

async function ensurePrompt() {
  const p = path.join(EXPORT_DIR, "README.md");
  try {
    await fs.access(p);
  } catch {
    await fs.writeFile(p, PROMPT, "utf8");
  }
}
