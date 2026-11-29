import { randomUUID } from "crypto";
import { HttpError } from "@/lib/attempts";
import { attemptFromCtx, route, type IdCtx } from "@/lib/api";
import { store } from "@/lib/store";
import type { ProctorEventType } from "@/lib/types";

const TYPES: ProctorEventType[] = ["tab_hidden", "window_blur", "copy", "paste", "cut", "context_menu"];

export const POST = route<IdCtx>(async (req, user, ctx) => {
  const { attempt } = await attemptFromCtx(ctx, user);
  const { type, detail } = (await req.json()) as { type?: ProctorEventType; detail?: string };
  if (!type || !TYPES.includes(type)) throw new HttpError(400, "Unknown event type");
  if (attempt.status === "completed" || attempt.status === "pending") return { ok: true, ignored: true };
  await store.addEvent({
    id: randomUUID(),
    attemptId: attempt.id,
    type,
    detail: detail ? String(detail).slice(0, 200) : null,
    createdAt: new Date().toISOString(),
  });
  return { ok: true };
});
