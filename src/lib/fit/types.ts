export type Story = {
  id: string;
  userId: string;
  tags: string[];
  headline: string;
  situation: string;
  task: string;
  actions: string[];
  result: string;
  learning: string;
  probes: string[];
};

export const PROMPTS = [
  { tag: "achievement", ask: "Tell me about the achievement you are proudest of.", sec: 90 },
  { tag: "leadership", ask: "Tell me about a time you led a team.", sec: 90 },
  { tag: "conflict", ask: "Tell me about a time you had a conflict with someone you worked with.", sec: 90 },
  { tag: "failure", ask: "Tell me about a time you failed.", sec: 90 },
  { tag: "influence", ask: "Tell me about a time you influenced people without having authority.", sec: 90 },
  { tag: "why consulting", ask: "Why consulting?", sec: 90 },
  { tag: "why bcg", ask: "Why BCG?", sec: 90 },
  { tag: "about me", ask: "Tell me about yourself.", sec: 120 },
];

export const PROBES = [
  "What exactly did you do, as opposed to the team?",
  "Who disagreed?",
  "What did you reject, and why?",
  "How do you know it worked?",
  "What would you do differently?",
  "What was the hardest moment?",
  "What would your teammates say about your part?",
];
