import { getState } from "@/lib/attempts";
import { attemptFromCtx, route, type IdCtx } from "@/lib/api";

export const dynamic = "force-dynamic";

export const GET = route<IdCtx>(async (_req, user, ctx) => {
  const { attempt, c } = await attemptFromCtx(ctx, user);
  return getState(attempt, c);
});
