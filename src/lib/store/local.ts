import { promises as fs } from "fs";
import path from "path";
import { SEED_CASES } from "../cases";
import type { Answer, Attempt, CaseDef, ProctorEvent, VideoRecording } from "../types";
import type { Doc, Store } from "./types";

// Local-mode store: a single JSON file under .data/.
// Writes are serialised through a promise chain so concurrent requests don't clobber each other.

type DB = {
  cases: CaseDef[];
  attempts: Attempt[];
  answers: Answer[];
  events: ProctorEvent[];
  videos: VideoRecording[];
  /** Added for live mode; absent in older db.json files */
  docs?: { kind: string; data: Doc }[];
};

const DATA_DIR = path.join(process.cwd(), ".data");
const DB_FILE = path.join(DATA_DIR, "db.json");

// Kept on globalThis so every route bundle in dev shares one lock.
const g = globalThis as { __caserunnerLock?: Promise<unknown> };
function locked<T>(fn: () => Promise<T>): Promise<T> {
  const run = (g.__caserunnerLock ?? Promise.resolve()).then(fn, fn);
  g.__caserunnerLock = run.catch(() => undefined);
  return run;
}

async function load(): Promise<DB> {
  let raw: string | null = null;
  try {
    raw = await fs.readFile(DB_FILE, "utf8");
  } catch {
    raw = null;
  }
  if (raw !== null) {
    const db = JSON.parse(raw) as DB;
    // Add new seed cases and upgrade seeds whose seedVersion went up (user-created cases are untouched)
    let changed = false;
    for (const seed of SEED_CASES) {
      const i = db.cases.findIndex((c) => c.id === seed.id);
      if (i < 0) {
        db.cases.push(structuredClone(seed));
        changed = true;
      } else if ((db.cases[i].seedVersion ?? 1) < (seed.seedVersion ?? 1)) {
        db.cases[i] = structuredClone(seed);
        changed = true;
      }
    }
    if (changed) await save(db);
    return db;
  }
  {
    const db: DB = { cases: structuredClone(SEED_CASES), attempts: [], answers: [], events: [], videos: [] };
    await save(db);
    return db;
  }
}

async function save(db: DB) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tmp = DB_FILE + ".tmp";
  await fs.writeFile(tmp, JSON.stringify(db, null, 2));
  await fs.rename(tmp, DB_FILE);
}

const read = <T>(fn: (db: DB) => T) => locked(async () => fn(await load()));
const write = <T>(fn: (db: DB) => T) =>
  locked(async () => {
    const db = await load();
    const out = fn(db);
    await save(db);
    return out;
  });

export const localStore: Store = {
  listDocs: <T extends Doc>(kind: string, userId: string) =>
    read((db) => (db.docs ?? []).filter((d) => d.kind === kind && d.data.userId === userId).map((d) => d.data as T)),
  getDoc: <T extends Doc>(kind: string, id: string) =>
    read((db) => ((db.docs ?? []).find((d) => d.kind === kind && d.data.id === id)?.data ?? null) as T | null),
  putDoc: (kind, doc) =>
    write((db) => {
      const docs = (db.docs ??= []);
      const i = docs.findIndex((d) => d.kind === kind && d.data.id === doc.id);
      if (i >= 0) docs[i] = { kind, data: doc };
      else docs.push({ kind, data: doc });
    }),
  deleteDoc: (kind, id) =>
    write((db) => {
      db.docs = (db.docs ?? []).filter((d) => !(d.kind === kind && d.data.id === id));
    }),
  updateDoc: <T extends Doc>(kind: string, id: string, fn: (doc: T) => void) =>
    write((db) => {
      const found = (db.docs ?? []).find((d) => d.kind === kind && d.data.id === id)?.data as T | undefined;
      if (!found) return null;
      fn(found);
      return found;
    }),

  listCases: () => read((db) => db.cases),
  getCase: (id) => read((db) => db.cases.find((c) => c.id === id) ?? null),
  upsertCase: (c) =>
    write((db) => {
      const i = db.cases.findIndex((x) => x.id === c.id);
      if (i >= 0) db.cases[i] = c;
      else db.cases.push(c);
    }),
  deleteCase: (id) =>
    write((db) => {
      db.cases = db.cases.filter((c) => c.id !== id);
    }),

  createAttempt: (a) =>
    write((db) => {
      db.attempts.push(a);
    }),
  getAttempt: (id) => read((db) => db.attempts.find((a) => a.id === id) ?? null),
  updateAttempt: (id, patch, ifStatus) =>
    write((db) => {
      const a = db.attempts.find((x) => x.id === id);
      if (!a) return null;
      if (ifStatus && !ifStatus.includes(a.status)) return null;
      Object.assign(a, patch);
      return { ...a };
    }),
  listAttempts: (userId) =>
    read((db) => db.attempts.filter((a) => a.userId === userId).sort((a, b) => b.createdAt.localeCompare(a.createdAt))),

  listAnswers: (attemptId) =>
    read((db) => db.answers.filter((a) => a.attemptId === attemptId).sort((a, b) => a.submittedAt.localeCompare(b.submittedAt))),
  insertAnswer: (ans) =>
    write((db) => {
      if (db.answers.some((a) => a.attemptId === ans.attemptId && a.questionId === ans.questionId)) return false;
      db.answers.push(ans);
      return true;
    }),
  updateAnswer: (id, patch) =>
    write((db) => {
      const a = db.answers.find((x) => x.id === id);
      if (a) Object.assign(a, patch);
    }),

  addEvent: (e) =>
    write((db) => {
      db.events.push(e);
    }),
  listEvents: (attemptId) => read((db) => db.events.filter((e) => e.attemptId === attemptId)),

  insertVideo: (v) =>
    write((db) => {
      if (db.videos.some((x) => x.attemptId === v.attemptId)) return false;
      db.videos.push(v);
      return true;
    }),
  getVideo: (attemptId) => read((db) => db.videos.find((v) => v.attemptId === attemptId) ?? null),
  updateVideo: (id, patch) =>
    write((db) => {
      const v = db.videos.find((x) => x.id === id);
      if (v) Object.assign(v, patch);
    }),
};
