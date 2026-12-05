import type { Answer, Attempt, CaseDef, ProctorEvent, VideoRecording } from "../types";

/** A schemaless per-user record (live attempts, fit stories). */
export type Doc = { id: string; userId: string };

export interface Store {
  listDocs<T extends Doc>(kind: string, userId: string): Promise<T[]>;
  getDoc<T extends Doc>(kind: string, id: string): Promise<T | null>;
  putDoc<T extends Doc>(kind: string, doc: T): Promise<void>;
  deleteDoc(kind: string, id: string): Promise<void>;
  /** Read-modify-write one record. `fn` mutates it; returns the saved record, or null if missing. */
  updateDoc<T extends Doc>(kind: string, id: string, fn: (doc: T) => void): Promise<T | null>;

  listCases(): Promise<CaseDef[]>;
  getCase(id: string): Promise<CaseDef | null>;
  upsertCase(c: CaseDef): Promise<void>;
  deleteCase(id: string): Promise<void>;

  createAttempt(a: Attempt): Promise<void>;
  getAttempt(id: string): Promise<Attempt | null>;
  /** Conditional update: only applies when the current status is in `ifStatus` (if given). Returns updated row or null. */
  updateAttempt(id: string, patch: Partial<Attempt>, ifStatus?: Attempt["status"][]): Promise<Attempt | null>;
  listAttempts(userId: string): Promise<Attempt[]>;

  listAnswers(attemptId: string): Promise<Answer[]>;
  /** Insert unless (attemptId, questionId) exists. Returns false on conflict (answers are final). */
  insertAnswer(a: Answer): Promise<boolean>;
  updateAnswer(id: string, patch: Partial<Answer>): Promise<void>;

  addEvent(e: ProctorEvent): Promise<void>;
  listEvents(attemptId: string): Promise<ProctorEvent[]>;

  insertVideo(v: VideoRecording): Promise<boolean>;
  getVideo(attemptId: string): Promise<VideoRecording | null>;
  updateVideo(id: string, patch: Partial<VideoRecording>): Promise<void>;
}
