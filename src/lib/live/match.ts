// Free-text trigger matching for clarifying questions and data requests.

const words = (s: string) => s.toLowerCase().replace(/[^a-z0-9&%$]+/g, " ").trim().split(" ").filter(Boolean);

/** True when every word of the trigger starts some word of the text (short words must match exactly). */
export function matchesTrigger(text: string, trigger: string) {
  const w = words(text);
  const t = words(trigger);
  return t.length > 0 && t.every((tw) => w.some((x) => (tw.length < 4 ? x === tw || x === `${tw}s` : x.startsWith(tw))));
}

/** Number of trigger words matched, used to pick the most specific clarification. */
export function matchStrength(text: string, triggers: string[]) {
  return Math.max(0, ...triggers.filter((t) => matchesTrigger(text, t)).map((t) => words(t).length));
}
