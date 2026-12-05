const count = (text: string, re: RegExp) => (text.match(re) ?? []).length;

export const fillerCount = (t: string) => count(t, /\b(um+|uh+|erm*|like|you know|basically|actually|sort of|kind of)\b/gi);

export const iWeCount = (t: string) => ({
  i: count(t, /\b(i|i'm|i've|i'd|i'll|my|me)\b/gi),
  we: count(t, /\b(we|we're|we've|we'd|we'll|our|us)\b/gi),
});

export const hasNumber = (t: string) =>
  /\d|\b(two|three|four|five|six|seven|eight|nine|ten|twenty|thirty|forty|fifty|hundred|thousand|million|half|doubled|tripled|percent)\b/i.test(t);

export const hasLearning = (t: string) =>
  /\b(learn(ed|t|ing)|lesson|taught me|takeaway|next time|differently|realised|realized|since then|now i)\b/i.test(t);
