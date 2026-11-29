import "server-only";
import { supabaseEnabled } from "../config";
import { localStore } from "./local";
import { supabaseStore } from "./supabase";
import type { Store } from "./types";

const base: Store = supabaseEnabled ? supabaseStore : localStore;

/** Write the attempt's Markdown review to answer-exports/. Never breaks the request that triggered it. */
export async function exportQuietly(attemptId: string) {
  try {
    const { exportAttempt } = await import("../exportAttempt");
    await exportAttempt(store, attemptId);
  } catch (err) {
    console.error("[export] could not write attempt review", err);
  }
}

export const store: Store = {
  ...base,
  async updateAttempt(id, patch, ifStatus) {
    const updated = await base.updateAttempt(id, patch, ifStatus);
    if (updated?.status === "completed") await exportQuietly(id);
    return updated;
  },
};
export type { Store };
