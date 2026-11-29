import type { PublicQuestion, Question, Response } from "./types";

type Q = PublicQuestion | Question;
const opts = (q: Q) => ("options" in q ? q.options : []);

/** Human-readable version of a candidate response (used in chat bubbles and review). */
export function formatResponse(q: Q, r: Response): string {
  switch (r.type) {
    case "skipped":
      return "(not answered)";
    case "mcq":
      return opts(q)[r.choice] ?? "?";
    case "multi":
      return r.choices.map((i) => opts(q)[i]).join("\n");
    case "rank":
    case "select_rank":
      return r.order.map((i, n) => `${n + 1}. ${opts(q)[i]}`).join("\n");
    case "numeric": {
      const raw = r.raw.trim();
      const unit = q.type === "numeric" && q.unit ? q.unit : "";
      // Append the unit only when the candidate typed a bare number
      return unit && /^[-−(]?[\d.,\s]+\)?$/.test(raw) ? `${raw} ${unit}` : raw;
    }
    case "text":
      return r.text;
  }
}

export function formatCorrect(q: Question): string {
  switch (q.type) {
    case "mcq":
      return q.options[q.answer];
    case "multi":
      return q.answer.map((i) => q.options[i]).join("\n");
    case "rank":
    case "select_rank":
      return q.answer.map((i, n) => `${n + 1}. ${q.options[i]}`).join("\n");
    case "numeric": {
      const tol = q.toleranceAbs !== undefined ? `±${q.toleranceAbs}` : `±${q.tolerancePct ?? 1}%`;
      return `${q.answer.toLocaleString("en-US", { maximumFractionDigits: 3 })}${q.unit ? ` ${q.unit}` : ""} (${tol})`;
    }
    case "text":
    case "video":
      return q.modelAnswer;
  }
}

export function clock(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

export function timeOfDay(iso: string | number) {
  return new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }).replace(" ", "");
}

export function mins(sec: number) {
  const m = Math.floor(sec / 60);
  const s = Math.round(sec % 60);
  return m ? `${m}m ${String(s).padStart(2, "0")}s` : `${s}s`;
}
