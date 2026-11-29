import { getState, HttpError, submitAnswer } from "@/lib/attempts";
import { attemptFromCtx, route, type IdCtx } from "@/lib/api";
import type { Response as Resp } from "@/lib/types";

export const POST = route<IdCtx>(async (req, user, ctx) => {
  const { attempt, c } = await attemptFromCtx(ctx, user);
  const body = (await req.json()) as { questionId?: string; response?: Resp };
  if (!body.questionId || !body.response) throw new HttpError(400, "questionId and response required");
  return getState(await submitAnswer(attempt, c, body.questionId, body.response), c);
});
