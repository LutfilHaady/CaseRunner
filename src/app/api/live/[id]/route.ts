import { route, type IdCtx } from "@/lib/api";
import { HttpError } from "@/lib/attempts";
import { applyAction, publicView, type Action, type Result } from "@/lib/live/engine";
import { exportLive } from "@/lib/live/export";
import { loadLive } from "@/lib/live/server";
import type { LiveAttempt } from "@/lib/live/types";
import { store } from "@/lib/store";

export const dynamic = "force-dynamic";

export const GET = route<IdCtx>(async (_req, user, ctx) => {
  const { attempt, c } = await loadLive((await ctx.params).id, user);
  return publicView(c, attempt);
});

export const POST = route<IdCtx>(async (req, user, ctx) => {
  const { id } = await ctx.params;
  const { c } = await loadLive(id, user);
  const action = (await req.json()) as Action;
  let result: Result = { ok: true };
  const saved = await store.updateDoc<LiveAttempt>("live", id, (a) => {
    result = applyAction(c, a, action);
  });
  if (!saved) throw new HttpError(404, "Attempt not found");
  const r = result as Result;
  if (!r.ok) throw new HttpError(409, r.error);
  if (saved.stage === "done") {
    // Never let a failed export break the case itself
    await exportLive(c, saved).catch((err) => console.error("[export] live attempt", err));
  }
  return publicView(c, saved);
});
