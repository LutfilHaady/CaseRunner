import { startRecording } from "@/lib/attempts";
import { attemptFromCtx, route, type IdCtx } from "@/lib/api";

// Claims the single attempt at the final recommendation. Called when the 60-second speaking window starts.
export const POST = route<IdCtx>(async (_req, user, ctx) => {
  const { attempt, c } = await attemptFromCtx(ctx, user);
  const a = await startRecording(attempt, c);
  return { recordingStartedAt: a.recordingStartedAt };
});
