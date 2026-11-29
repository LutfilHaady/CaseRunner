/**
 * Progress weighted by each question's expected time, not by count.
 * E.g. Q1 = 3 min and Q2 = 6 min of a 30-min case → after Q1: 10%, after Q2: 30%.
 * The video question is excluded from the weighting; the bar reaches 100% at completion.
 */
export function weightedProgress(
  questions: { id: string; type: string; expectedMinutes: number }[],
  answeredIds: Set<string>,
  completed: boolean,
) {
  if (completed) return 100;
  const caseQs = questions.filter((q) => q.type !== "video");
  const total = caseQs.reduce((s, q) => s + Math.max(0, q.expectedMinutes), 0);
  if (total <= 0) return Math.round((answeredIds.size / Math.max(1, caseQs.length)) * 100);
  const done = caseQs.filter((q) => answeredIds.has(q.id)).reduce((s, q) => s + Math.max(0, q.expectedMinutes), 0);
  return Math.min(100, Math.round((done / total) * 100));
}
