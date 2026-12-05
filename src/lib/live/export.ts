import "server-only";
import { promises as fs } from "fs";
import path from "path";
import { EXPORT_DIR } from "../exportAttempt";
import { mins } from "../format";
import { liveScore, unlockedIds } from "./engine";
import { fillerCount } from "./speech";
import { NUDGE_PENALTY, STAGE_INFO, type LiveAttempt, type LiveCase } from "./types";

const cell = (v: unknown) => String(v ?? "").replace(/\|/g, "\\|").replace(/\n/g, " ");
const table = (cols: string[], rows: unknown[][]) =>
  [cols, cols.map(() => "---"), ...rows].map((r) => `| ${r.map(cell).join(" | ")} |`).join("\n");
const list = (items: string[]) => (items.length ? items.map((i) => `- ${i}`).join("\n") : "_none_");
const quote = (s: string) => s.split("\n").map((l) => `> ${l}`).join("\n");

export async function exportLive(c: LiveCase, a: LiveAttempt) {
  const shown = unlockedIds(c, a);
  const started = new Date(a.createdAt);
  const score = liveScore(a, NUDGE_PENALTY);
  const total = a.completedAt ? (Date.parse(a.completedAt) - started.getTime()) / 1000 : 0;

  const md = [
    `# ${c.title}: live case attempt`,
    `- **Pacing:** ${a.pacing === "candidate" ? "candidate-led" : "directive"}\n- **Mode:** ${a.quiet ? "quiet (typed answers, so do not judge delivery)" : "spoken"}\n- **Taken:** ${started.toLocaleString("en-SG", { dateStyle: "medium", timeStyle: "short" })}\n- **Total time:** ${mins(total)} (target ${c.targetMinutes} min)\n- **Nudges used:** ${a.nudges.length} (−${NUDGE_PENALTY} points each)\n- **Self-score:** ${score === null ? "not scored yet" : `${score}%`}`,
    "> To grade: please assess this attempt against the rubric below, using the transcripts, timings and model answers. Be strict, quote my words and give my top 3 fixes.",
    "## Case prompt",
    c.prompt,
    "## Stage timings",
    table(["Stage", "Time", "Target"], a.stageLog.map((s) => [
      STAGE_INFO[s.stage].label,
      s.leftAt ? mins((Date.parse(s.leftAt) - Date.parse(s.enteredAt)) / 1000) : "n/a",
      mins(STAGE_INFO[s.stage].targetSec),
    ])),
    "## Clarifying questions I asked",
    list(a.clarifications.map((x) => `${x.q} → ${x.answer ?? "(no information given)"}`)),
    "## Data requests",
    list(a.requests.map((x) => `${x.q} → ${x.exhibitIds.join(", ") || "(nothing unlocked)"}`)),
    "## Nudges used",
    list(a.nudges.map((n) => `${STAGE_INFO[n.stage].label}: ${n.text}`)),
    "## Maths",
  ];

  for (const q of c.questions.filter((x) => x.stage === "math")) {
    const ans = a.answers[q.id];
    md.push(
      `### ${q.ask}`,
      `**My answer:** ${ans ? `${ans.raw} (${ans.correct ? "correct" : "wrong"})` : "not answered"}\n**Correct:** ${q.answer} ${q.unit ?? ""}`,
      list(q.solutionSteps),
      ...(q.soWhat ? [`**So what:** ${q.soWhat}`] : []),
    );
  }

  md.push(a.quiet ? "## Typed answers" : "## Spoken answers");
  const spoken: [string, string, string][] = [
    ["structure", "Structure", c.interviewerGuide.idealStructure.join("; ")],
    ...c.questions
      .filter((q) => q.stage === "brainstorm")
      .map((q): [string, string, string] => [`brainstorm:${q.id}`, `Brainstorm: ${q.ask}`, (q.idealBuckets ?? []).join("; ")]),
    ["synthesis", "Synthesis", c.synthesis.modelAnswer],
  ];
  for (const [key, title, model] of spoken) {
    const r = a.recordings[key];
    md.push(`### ${title}`);
    if (a.quiet) md.push(quote(a.typed?.[key] || "(nothing typed)"));
    else if (!r) md.push("_Not recorded._");
    else
      md.push(
        `${mins(r.durationSec)} spoken · ${r.silences.length} long silences · ${r.transcript ? `${fillerCount(r.transcript)} filler words` : "no transcript"}`,
        quote(r.transcript || "(no transcript)"),
      );
    md.push(`**Model / ideal:** ${model}`);
  }

  md.push(
    "## Synthesis must include",
    list(c.synthesis.mustInclude),
    "## Rubric and scores",
    table(
      ["Dimension", "1", "3", "5", "Self", "Partner"],
      c.rubric.map((r) => [r.dim, r.anchors["1"], r.anchors["3"], r.anchors["5"], a.selfScores[r.dim] ?? "", a.partnerScores[r.dim] ?? ""]),
    ),
    "## Exhibits I unlocked",
  );
  for (const e of c.exhibits.filter((x) => shown.includes(x.id)))
    md.push(`### ${e.title}`, e.table ? table(e.table.columns, e.table.rows) : (e.image ?? ""));
  const missed = c.exhibits.filter((x) => !shown.includes(x.id));
  md.push("## Exhibits I never asked for", list(missed.map((e) => `${e.title}: ${e.expectedInsight}`)));
  if (a.notes.trim()) md.push("## My notes", quote(a.notes));

  await fs.mkdir(EXPORT_DIR, { recursive: true });
  const pad = (x: number) => String(x).padStart(2, "0");
  const stamp = `${started.getFullYear()}-${pad(started.getMonth() + 1)}-${pad(started.getDate())}_${pad(started.getHours())}${pad(started.getMinutes())}`;
  const file = path.join(EXPORT_DIR, `${stamp}_${c.id}_${a.id.slice(0, 6)}.md`);
  await fs.writeFile(file, md.join("\n\n") + "\n", "utf8");
  return file;
}
