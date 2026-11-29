import { saveFinal } from "@/lib/attempts";
import { attemptFromCtx, route, type IdCtx } from "@/lib/api";

// Final spoken recommendation: saves the candidate's written note of what they said.
export const POST = route<IdCtx>(async (req, user, ctx) => {
  const { attempt, c } = await attemptFromCtx(ctx, user);
  const { transcript, durationSec } = (await req.json()) as { transcript?: string; durationSec?: number };
  await saveFinal(attempt, c, Number(durationSec ?? 0), (transcript ?? "").slice(0, 5000));
  return { ok: true };
});
