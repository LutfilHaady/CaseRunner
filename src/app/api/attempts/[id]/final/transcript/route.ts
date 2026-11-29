import { HttpError } from "@/lib/attempts";
import { attemptFromCtx, route, type IdCtx } from "@/lib/api";
import { exportQuietly, store } from "@/lib/store";

// Review mode: edit the transcript (clears cached LLM feedback so it is regenerated).
export const PUT = route<IdCtx>(async (req, user, ctx) => {
  const { attempt } = await attemptFromCtx(ctx, user);
  if (attempt.status !== "completed") throw new HttpError(409, "Available after the test");
  const v = await store.getVideo(attempt.id);
  if (!v) throw new HttpError(404, "No recording");
  const { transcript } = (await req.json()) as { transcript?: string };
  await store.updateVideo(v.id, { transcript: (transcript ?? "").slice(0, 5000) || null, feedback: null });
  // Keep the Markdown export in answer-exports/ in sync with the edited notes
  await exportQuietly(attempt.id);
  return { ok: true };
});
