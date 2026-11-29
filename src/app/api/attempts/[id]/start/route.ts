import { getState, startAttempt } from "@/lib/attempts";
import { attemptFromCtx, route, type IdCtx } from "@/lib/api";

// Starts the server-side case timer (after the tour / welcome modal is dismissed).
export const POST = route<IdCtx>(async (req, user, ctx) => {
  const { attempt, c } = await attemptFromCtx(ctx, user);
  const { tourTaken } = (await req.json().catch(() => ({}))) as { tourTaken?: boolean };
  return getState(await startAttempt(attempt, Boolean(tourTaken)), c);
});
