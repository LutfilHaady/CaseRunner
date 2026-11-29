// ---------- Case content ----------

export type TableExhibit = {
  kind: "table";
  columns: string[];
  rows: (string | number)[][];
  /** Row indexes to highlight (e.g. totals) */
  highlightRows?: number[];
  note?: string;
};

export type ChartSeries = { name: string; values: number[] };

export type BarExhibit = {
  kind: "bar";
  categories: string[];
  series: ChartSeries[];
  unit?: string;
  note?: string;
};

export type LineExhibit = {
  kind: "line";
  categories: string[];
  series: ChartSeries[];
  unit?: string;
  /** Optional horizontal reference line (e.g. breakeven) */
  reference?: { value: number; label: string };
  note?: string;
};

export type TextExhibit = { kind: "text"; body: string; note?: string };

export type ExhibitBody = TableExhibit | BarExhibit | LineExhibit | TextExhibit;

export type Exhibit = { id: string; title: string } & ExhibitBody;

export type QuestionType =
  | "mcq"
  | "multi"
  | "rank"
  | "select_rank"
  | "numeric"
  | "text"
  | "video";

type QBase = {
  id: string;
  /** Optional bot message shown before the question bubble (context / new info) */
  preamble?: string;
  prompt: string;
  /** Exhibits introduced with this question (shown inline + added to sidebar) */
  exhibitIds?: string[];
  /** Time budget used for weighted progress and time-vs-expected review */
  expectedMinutes: number;
  /** Scoring weight (defaults to 1) */
  weight?: number;
  /** Worked solution shown in Review mode */
  explanation: string;
};

export type McqQuestion = QBase & { type: "mcq"; options: string[]; answer: number };
export type MultiQuestion = QBase & {
  type: "multi";
  options: string[];
  selectCount: number;
  answer: number[];
};
export type RankQuestion = QBase & {
  type: "rank";
  options: string[];
  /** Option indexes in the correct order (first = top) */
  answer: number[];
};
export type SelectRankQuestion = QBase & {
  type: "select_rank";
  options: string[];
  selectCount: number;
  /** Ordered option indexes of the correct top-K */
  answer: number[];
};
export type NumericQuestion = QBase & {
  type: "numeric";
  answer: number;
  /** Relative tolerance in percent (default 1) */
  tolerancePct?: number;
  /** Absolute tolerance, in the question's unit (overrides pct when set) */
  toleranceAbs?: number;
  /** Display unit, e.g. "$M", "%", "units" */
  unit?: string;
  /** Value of one unit in base terms, e.g. 1e6 for "$M". Enables "12.5bn"-style input. */
  unitScale?: number;
};
export type TextQuestion = QBase & {
  type: "text";
  minWords?: number;
  maxWords?: number;
  /** Keywords used for the heuristic grade when LLM grading is off */
  keywords?: string[];
  modelAnswer: string;
};
export type VideoQuestion = QBase & {
  type: "video";
  prepSeconds: number;
  recordSeconds: number;
  modelAnswer: string;
};

export type Question =
  | McqQuestion
  | MultiQuestion
  | RankQuestion
  | SelectRankQuestion
  | NumericQuestion
  | TextQuestion
  | VideoQuestion;

export type CaseDef = {
  id: string;
  /** "case" (default) is a full business case; "drill" is a short timed maths drill */
  kind?: "case" | "drill";
  /** Bump when a seed case changes so local stores pick up the new version */
  seedVersion?: number;
  title: string;
  client: string;
  industry: string;
  summary: string;
  difficulty: "Easy" | "Medium" | "Hard";
  durationMinutes: number;
  /** Intro paragraphs from the bot, separated by blank lines */
  intro: string;
  introExhibitIds?: string[];
  exhibits: Exhibit[];
  questions: Question[];
};

// ---------- Client-safe (sanitized) content ----------

export type PublicQuestion =
  | Omit<McqQuestion, "answer" | "explanation">
  | Omit<MultiQuestion, "answer" | "explanation">
  | Omit<RankQuestion, "answer" | "explanation">
  | Omit<SelectRankQuestion, "answer" | "explanation">
  | Omit<NumericQuestion, "answer" | "explanation" | "tolerancePct" | "toleranceAbs">
  | Omit<TextQuestion, "explanation" | "keywords" | "modelAnswer">
  | Omit<VideoQuestion, "explanation" | "modelAnswer">;

export type PublicCase = Omit<CaseDef, "questions"> & { questions: PublicQuestion[] };

// ---------- Attempts ----------

export type AttemptStatus = "pending" | "in_progress" | "video" | "completed";

export type Attempt = {
  id: string;
  userId: string;
  caseId: string;
  status: AttemptStatus;
  createdAt: string;
  startedAt: string | null;
  caseEndedAt: string | null;
  videoPrepStartedAt: string | null;
  recordingStartedAt: string | null;
  completedAt: string | null;
  tourTaken: boolean;
  endReason: "finished" | "timeout" | "submitted" | null;
};

/** Response payload per question type */
export type Response =
  | { type: "mcq"; choice: number }
  | { type: "multi"; choices: number[] }
  | { type: "rank"; order: number[] }
  | { type: "select_rank"; order: number[] }
  | { type: "numeric"; raw: string }
  | { type: "text"; text: string }
  | { type: "skipped" };

export type Feedback = {
  source: "auto" | "heuristic" | "llm";
  summary: string;
  parsedValue?: number;
};

export type Answer = {
  id: string;
  attemptId: string;
  questionId: string;
  response: Response;
  submittedAt: string;
  timeSpentSec: number;
  correct: boolean | null;
  score: number; // 0..1
  feedback: Feedback | null;
};

export type ProctorEventType =
  | "tab_hidden"
  | "window_blur"
  | "copy"
  | "paste"
  | "cut"
  | "context_menu";

export type ProctorEvent = {
  id: string;
  attemptId: string;
  type: ProctorEventType;
  detail: string | null;
  createdAt: string;
};

export type VideoFeedback = {
  overall: string;
  answerFirst: { ok: boolean; note: string };
  supportingPoints: { ok: boolean; note: string };
  riskAndNextStep: { ok: boolean; note: string };
  score: number; // 0..1
};

export type VideoRecording = {
  id: string;
  attemptId: string;
  storagePath: string;
  mimeType: string;
  durationSec: number;
  transcript: string | null;
  feedback: VideoFeedback | null;
  createdAt: string;
};

export type User = { id: string; email: string; name: string; isAdmin: boolean };

// ---------- Live state sent to the test UI ----------

export type AttemptState = {
  attempt: Attempt;
  case: PublicCase;
  answers: Pick<Answer, "questionId" | "response" | "submittedAt">[];
  serverNow: number;
  /** ms epoch when the case timer ends (null while pending) */
  caseDeadline: number | null;
  /** ms epoch when video prep ends (null unless in video phase) */
  prepDeadline: number | null;
  hasVideo: boolean;
};
