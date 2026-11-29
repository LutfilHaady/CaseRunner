import type { Feedback, NumericQuestion, Question, Response } from "./types";

export type Grade = { correct: boolean | null; score: number; feedback: Feedback };

const SUFFIX: Record<string, number> = {
  k: 1e3,
  thousand: 1e3,
  m: 1e6,
  mm: 1e6,
  mn: 1e6,
  mil: 1e6,
  million: 1e6,
  b: 1e9,
  bn: 1e9,
  billion: 1e9,
};

/**
 * Parse free numeric input with unit awareness.
 * "12.5", "$12.5M", "12,500,000", "1.2bn", "-2.25", "(2.25)", "63.3%".
 * Returns the value expressed in the question's unit (e.g. $M), or null.
 */
export function parseNumeric(raw: string, q: Pick<NumericQuestion, "unit" | "unitScale">): number | null {
  let s = raw.trim().toLowerCase().replace(/[\s,]/g, "").replace(/[$€£]/g, "");
  if (!s) return null;
  let negative = false;
  if (/^\(.*\)$/.test(s)) {
    negative = true;
    s = s.slice(1, -1);
  }
  if (s.startsWith("-") || s.startsWith("−")) {
    negative = !negative;
    s = s.slice(1);
  }
  const m = s.match(/^(\d*\.?\d+)([a-z%]*)$/);
  if (!m) return null;
  let value = parseFloat(m[1]);
  const suffix = m[2].replace(/units?$|bikes?$|pax$|usd$|dollars?$/, "");
  if (suffix === "%") {
    // treat "%" as already in percentage points
  } else if (suffix) {
    const mult = SUFFIX[suffix];
    if (!mult) return null;
    const scale = q.unitScale ?? 1;
    value = (value * mult) / scale;
  } else if (q.unitScale && q.unitScale > 1 && value >= q.unitScale / 10) {
    // Bare number that is clearly in base units (e.g. 2250000 for a $M question)
    value = value / q.unitScale;
  }
  return negative ? -value : value;
}

export function gradeNumeric(q: NumericQuestion, raw: string): Grade {
  const v = parseNumeric(raw, q);
  if (v === null)
    return { correct: false, score: 0, feedback: { source: "auto", summary: `Could not read "${raw}" as a number.` } };
  const candidates = [v];
  // Percent questions: also accept a decimal fraction (0.5 => 50%)
  if (q.unit === "%" && Math.abs(v) <= 1 && Math.abs(q.answer) > 1) candidates.push(v * 100);
  const tol = q.toleranceAbs ?? (Math.abs(q.answer) * (q.tolerancePct ?? 0.5)) / 100;
  const hit = candidates.find((c) => Math.abs(c - q.answer) <= tol + 1e-9);
  const parsed = hit ?? v;
  const unit = q.unit ? ` ${q.unit}` : "";
  return {
    correct: hit !== undefined,
    score: hit !== undefined ? 1 : 0,
    feedback: {
      source: "auto",
      parsedValue: parsed,
      summary:
        hit !== undefined
          ? `Read as ${fmt(parsed)}${unit}: within tolerance of ${fmt(q.answer)}${unit}.`
          : `Read as ${fmt(parsed)}${unit}; expected ${fmt(q.answer)}${unit} (±${fmt(tol)}).`,
    },
  };
}

function fmt(n: number) {
  return Number.isInteger(n) ? n.toLocaleString("en-US") : n.toLocaleString("en-US", { maximumFractionDigits: 3 });
}

/** Fraction of item pairs whose relative order matches (Kendall-style concordance). */
function pairConcordance(given: number[], correct: number[]) {
  const pos = new Map(correct.map((v, i) => [v, i]));
  const items = given.filter((g) => pos.has(g));
  let total = 0;
  let good = 0;
  for (let i = 0; i < items.length; i++)
    for (let j = i + 1; j < items.length; j++) {
      total++;
      if (pos.get(items[i])! < pos.get(items[j])!) good++;
    }
  return total === 0 ? 1 : good / total;
}

export function wordCount(text: string) {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

export function gradeAnswer(q: Question, r: Response): Grade {
  if (r.type === "skipped")
    return { correct: false, score: 0, feedback: { source: "auto", summary: "Not answered." } };

  switch (q.type) {
    case "mcq": {
      if (r.type !== "mcq") break;
      const ok = r.choice === q.answer;
      return { correct: ok, score: ok ? 1 : 0, feedback: { source: "auto", summary: ok ? "Correct." : "Incorrect." } };
    }
    case "multi": {
      if (r.type !== "multi") break;
      const want = new Set(q.answer);
      const hits = r.choices.filter((c) => want.has(c)).length;
      const wrong = r.choices.length - hits;
      const ok = hits === want.size && wrong === 0;
      const score = Math.max(0, (hits - wrong) / want.size);
      return {
        correct: ok,
        score,
        feedback: { source: "auto", summary: `${hits} of ${want.size} correct selections${wrong ? `, ${wrong} incorrect` : ""}.` },
      };
    }
    case "rank": {
      if (r.type !== "rank") break;
      const ok = r.order.length === q.answer.length && r.order.every((v, i) => v === q.answer[i]);
      const score = ok ? 1 : pairConcordance(r.order, q.answer);
      return {
        correct: ok,
        score,
        feedback: { source: "auto", summary: ok ? "Order is exactly right." : `${Math.round(score * 100)}% of pairwise orderings correct.` },
      };
    }
    case "select_rank": {
      if (r.type !== "select_rank") break;
      const want = new Set(q.answer);
      const hits = r.order.filter((v) => want.has(v)).length;
      const selScore = hits / q.answer.length;
      const ordScore = hits >= 2 ? pairConcordance(r.order, q.answer) : hits === 1 ? 1 : 0;
      const ok = r.order.length === q.answer.length && r.order.every((v, i) => v === q.answer[i]);
      const score = ok ? 1 : 0.6 * selScore + 0.4 * ordScore * selScore;
      return {
        correct: ok,
        score,
        feedback: {
          source: "auto",
          summary: ok ? "Correct selection and order." : `${hits} of ${q.answer.length} correct items selected; order ${Math.round(ordScore * 100)}% consistent.`,
        },
      };
    }
    case "numeric": {
      if (r.type !== "numeric") break;
      return gradeNumeric(q, r.raw);
    }
    case "text": {
      if (r.type !== "text") break;
      const text = r.text.toLowerCase();
      const kws = q.keywords ?? [];
      const found = kws.filter((k) => text.includes(k.toLowerCase()));
      const wc = wordCount(r.text);
      const lengthOk = wc >= (q.minWords ?? 0);
      const score = kws.length ? Math.min(1, found.length / Math.max(3, Math.ceil(kws.length / 2))) * (lengthOk ? 1 : 0.5) : lengthOk ? 1 : 0.5;
      return {
        correct: null,
        score,
        feedback: {
          source: "heuristic",
          summary: `Keyword check: mentioned ${found.length ? found.join(", ") : "none"} of the key ideas (${wc} words). Compare with the model answer.`,
        },
      };
    }
  }
  return { correct: false, score: 0, feedback: { source: "auto", summary: "Response type did not match question." } };
}

/** Validate a response before accepting it (shape + basic constraints). */
export function validateResponse(q: Question, r: Response): string | null {
  const n = "options" in q ? q.options.length : 0;
  const valid = (i: number) => Number.isInteger(i) && i >= 0 && i < n;
  switch (q.type) {
    case "mcq":
      return r.type === "mcq" && valid(r.choice) ? null : "Choose one option.";
    case "multi":
      return r.type === "multi" && r.choices.length === q.selectCount && new Set(r.choices).size === r.choices.length && r.choices.every(valid)
        ? null
        : `Select exactly ${q.selectCount} options.`;
    case "rank":
      return r.type === "rank" && r.order.length === n && new Set(r.order).size === n && r.order.every(valid)
        ? null
        : "Rank all options.";
    case "select_rank":
      return r.type === "select_rank" && r.order.length === q.selectCount && new Set(r.order).size === r.order.length && r.order.every(valid)
        ? null
        : `Select and rank exactly ${q.selectCount} options.`;
    case "numeric":
      return r.type === "numeric" && r.raw.trim() ? null : "Enter a number.";
    case "text":
      return r.type === "text" && r.text.trim() ? null : "Enter your answer.";
    case "video":
      return "Video questions are answered with the recorder.";
  }
}
