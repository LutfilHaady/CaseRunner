import "server-only";
import path from "path";
import { HttpError } from "../attempts";
import { store } from "../store";
import type { User } from "../types";
import { liveCase } from "./cases";
import type { LiveAttempt } from "./types";

export const AUDIO_DIR = path.join(process.cwd(), ".data", "audio");

export const audioPath = (attemptId: string, key: string) =>
  path.join(AUDIO_DIR, attemptId.replace(/[^a-z0-9-]/gi, ""), key.replace(/[^a-z0-9-]/gi, "_"));

export async function loadLive(id: string, user: User) {
  const attempt = await store.getDoc<LiveAttempt>("live", id);
  if (!attempt || attempt.userId !== user.id) throw new HttpError(404, "Attempt not found");
  const c = liveCase(attempt.caseId);
  if (!c) throw new HttpError(404, "Case not found");
  return { attempt, c };
}
