export type LiveExhibit = {
  id: string;
  title: string;
  unlockTriggers: string[];
  table?: { columns: string[]; rows: (string | number)[][]; note?: string };
  /** Path under /public */
  image?: string;
  expectedInsight: string;
};

export type LiveQuestion = {
  id: string;
  stage: "math" | "brainstorm";
  afterExhibit?: string;
  ask: string;
  answer?: number;
  unit?: string;
  /** Value of one unit in base terms (1e6 for "$M"), as in the online cases */
  unitScale?: number;
  /** Relative tolerance in percent (default 0.5) */
  tolerance?: number;
  solutionSteps: string[];
  soWhat?: string;
  idealBuckets?: string[];
  timerSec?: number;
};

export type RubricDim = { dim: string; scale: number; anchors: Record<string, string> };

export type LiveCase = {
  id: string;
  mode: "live";
  seedVersion: number;
  title: string;
  industry: string;
  type: string;
  difficulty: "Easy" | "Medium" | "Hard";
  targetMinutes: number;
  prompt: string;
  clarifications: { triggers: string[]; answer: string }[];
  interviewerGuide: { idealStructure: string[]; hypothesisHint: string; pushbacks: string[]; nudges: string[] };
  exhibits: LiveExhibit[];
  questions: LiveQuestion[];
  synthesis: { timerSec: number; modelAnswer: string; mustInclude: string[] };
  rubric: RubricDim[];
};

export type Pacing = "candidate" | "directive";

export const STAGES = [
  "prompt",
  "clarify",
  "structure_paper",
  "structure_speak",
  "analysis",
  "brainstorm",
  "synthesis",
  "done",
] as const;
export type Stage = (typeof STAGES)[number];

export const STAGE_INFO: Record<Stage, { label: string; targetSec: number }> = {
  prompt: { label: "Prompt", targetSec: 90 },
  clarify: { label: "Clarify", targetSec: 150 },
  structure_paper: { label: "Structure on paper", targetSec: 90 },
  structure_speak: { label: "Say your structure", targetSec: 150 },
  analysis: { label: "Data and maths", targetSec: 840 },
  brainstorm: { label: "Brainstorm", targetSec: 240 },
  synthesis: { label: "Synthesis", targetSec: 120 },
  done: { label: "Done", targetSec: 0 },
};

export const PAPER_MIN_SEC = 60;
export const PAPER_MAX_SEC = 90;
export const NUDGE_PENALTY = 5;

export type Recording = {
  durationSec: number;
  mimeType: string | null;
  hasAudio: boolean;
  transcript: string;
  silences: { atSec: number; sec: number }[];
  at: string;
};

export type LiveAttempt = {
  id: string;
  userId: string;
  caseId: string;
  pacing: Pacing;
  createdAt: string;
  completedAt: string | null;
  stage: Stage;
  stageLog: { stage: Stage; enteredAt: string; leftAt: string | null }[];
  clarifications: { q: string; answer: string | null; at: string }[];
  requests: { q: string; exhibitIds: string[]; at: string }[];
  nudges: { text: string; stage: Stage; at: string }[];
  answers: Record<string, { raw: string; correct: boolean; summary: string; at: string }>;
  /** Keys: "structure", "brainstorm:<questionId>", "synthesis" */
  recordings: Record<string, Recording>;
  selfScores: Record<string, number>;
  partnerScores: Record<string, number>;
  notes: string;
  /** Quiet mode: spoken stages are typed instead. Absent on older attempts. */
  quiet?: boolean;
  typed?: Record<string, string>;
};

export const QUIET_WORD_LIMIT = 150;
export const QUIET_SYNTHESIS_SEC = 180;
