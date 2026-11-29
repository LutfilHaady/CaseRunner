import { getState, submitTest } from "@/lib/attempts";
import { attemptFromCtx, route, type IdCtx } from "@/lib/api";

export const POST = route<IdCtx>(async (_req, user, ctx) => {
  const { attempt, c } = await attemptFromCtx(ctx, user);
  return getState(await submitTest(attempt, c), c);
});
