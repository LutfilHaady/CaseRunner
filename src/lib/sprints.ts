// Case-maths item generators. Pure; `rnd` returns [0, 1).
import { gradeNumeric } from "./grading.ts";

export type SprintItem = { prompt: string; setup: string; answer: number; unit: string; unitScale: number };
type Rnd = () => number;
export type Generator = { id: string; label: string; make: (rnd: Rnd) => SprintItem };

const int = (r: Rnd, lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1));
const pick = <T,>(r: Rnd, xs: readonly T[]) => xs[Math.floor(r() * xs.length)];
const n = (x: number) => x.toLocaleString("en-US", { maximumFractionDigits: 2 });
const item = (prompt: string, setup: string, answer: number, unit = "", unitScale = 1): SprintItem => ({
  prompt, setup, answer: +answer.toFixed(6), unit, unitScale,
});

export const GENERATORS: Generator[] = [
  {
    id: "percent",
    label: "Percentage of awkward numbers",
    make: (r) => {
      const p = int(r, 3, 19) * pick(r, [1, 2, 3]) + pick(r, [0, 0.5]);
      const base = int(r, 12, 98) * pick(r, [10, 100, 1000]) + int(r, 1, 9) * 5;
      return item(`What is ${p}% of ${n(base)}?`, "Split into 10%, 1% and 0.5% blocks", (p / 100) * base);
    },
  },
  {
    id: "change",
    label: "Percentage change",
    make: (r) => {
      const from = int(r, 8, 80) * 5;
      const pct = pick(r, [-35, -24, -18, -12, -8, 8, 12, 15, 18, 24, 35, 45, 60]);
      const to = +(from * (1 + pct / 100)).toFixed(2);
      return item(`Revenue moves from $${n(from)}M to $${n(to)}M. What is the percentage change? (minus for a fall)`, "(new − old) ÷ old", pct, "%");
    },
  },
  {
    id: "growth",
    label: "CAGR and Rule of 72",
    make: (r) => {
      if (r() < 0.5) {
        const rate = pick(r, [2, 3, 4, 6, 8, 9, 12, 18, 24]);
        return item(`A market grows ${rate}% a year. Using the Rule of 72, how many years to double?`, "72 ÷ growth rate", 72 / rate, "years");
      }
      const rate = pick(r, [10, 20, 30, 50]);
      const years = pick(r, [2, 3]);
      const start = pick(r, [100, 200, 500, 1000]);
      const end = +(start * (1 + rate / 100) ** years).toFixed(2);
      return item(`Sales grow from $${n(start)}M to $${n(end)}M over ${years} years. What is the CAGR?`, `Find the yearly factor that, applied ${years} times, gives end ÷ start`, rate, "%");
    },
  },
  {
    id: "breakeven",
    label: "Breakeven volume",
    make: (r) => {
      const margin = pick(r, [4, 5, 8, 12, 15, 25, 40, 45]);
      const units = int(r, 4, 60) * 5000;
      const variable = int(r, 3, 40);
      return item(
        `Fixed costs are $${n(margin * units)}. Price is $${variable + margin} and variable cost $${variable} per unit. How many units to break even?`,
        "Fixed cost ÷ (price − variable cost)",
        units,
        "units",
      );
    },
  },
  {
    id: "margin",
    label: "Margin per unit",
    make: (r) => {
      const price = int(r, 6, 60) / 2;
      const cut = pick(r, [15, 20, 25, 30, 35, 40]);
      const cost = +(price * pick(r, [0.2, 0.3, 0.4])).toFixed(2);
      return item(
        `Retail price $${price.toFixed(2)}, the retailer keeps ${cut}%, unit cost $${cost.toFixed(2)}. What is your margin per unit?`,
        "Price × (1 − retailer cut) − unit cost",
        price * (1 - cut / 100) - cost,
        "$",
      );
    },
  },
  {
    id: "zeros",
    label: "Big-number division",
    make: (r) => {
      const q = pick(r, [12, 15, 24, 35, 45, 60, 75, 80, 125, 250]);
      const d = pick(r, [2, 3, 4, 5, 6, 8, 12, 15]);
      const total = q * d;
      switch (int(r, 0, 3)) {
        case 0:
          return item(`$${n(total / 10)}B of sales across ${d}M customers. Sales per customer in $?`, "Billions ÷ millions = thousands", q * 100, "$");
        case 1:
          return item(`$${n(total)}M of profit on ${d}B units. Profit per unit in cents?`, "Millions ÷ billions = thousandths of a dollar", q / 10, "cents");
        case 2:
          return item(`A $${n(total / 10)}B market with average spend of $${d * 100} a year. How many customers, in millions?`, "Billions ÷ hundreds = ten millions", q, "M", 1e6);
        default:
          return item(`$${n(total)}M of revenue from ${n(d * 1000)} stores. Revenue per store in $ thousands?`, "Millions ÷ thousands = thousands", q, "$k");
      }
    },
  },
  {
    id: "sizing",
    label: "Singapore market sizing",
    make: (r) => {
      const share = pick(r, [10, 20, 25, 30, 40, 60, 80]);
      switch (int(r, 0, 2)) {
        case 0: {
          const spend = pick(r, [50, 120, 200, 300, 500, 600]);
          return item(
            `1.49M resident households. ${share}% buy a service at $${spend} a year. Market size in $ millions?`,
            "Households × share × annual spend",
            1.49 * (share / 100) * spend,
            "$M",
            1e6,
          );
        }
        case 1: {
          const times = pick(r, [1, 2, 3, 5]);
          const price = pick(r, [2, 3, 4, 5]);
          return item(
            `6.1M people. ${share}% buy a drink ${times} time(s) a week at $${price}. Annual market in $ millions? (50 weeks)`,
            "Population × share × times a week × 50 × price",
            6.1 * (share / 100) * times * 50 * price,
            "$M",
            1e6,
          );
        }
        default: {
          const price = pick(r, [10, 15, 20, 40]);
          return item(
            `1.49M households of about 3 people. ${share}% of people buy one item a year at $${price}. Market in $ millions?`,
            "Households × 3 × share × price",
            1.49 * 3 * (share / 100) * price,
            "$M",
            1e6,
          );
        }
      }
    },
  },
];

/** Same 0.5% tolerance and number parsing as the online cases. */
export function checkItem(it: SprintItem, raw: string) {
  return (
    gradeNumeric(
      { id: "s", type: "numeric", prompt: it.prompt, answer: it.answer, unit: it.unit, unitScale: it.unitScale, expectedMinutes: 0, explanation: "" },
      raw,
    ).correct === true
  );
}

export function median(xs: number[]) {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}
