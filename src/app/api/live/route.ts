import { randomUUID } from "crypto";
import { route } from "@/lib/api";
import { HttpError } from "@/lib/attempts";
import { liveCase } from "@/lib/live/cases";
import { newLiveAttempt } from "@/lib/live/engine";
import { store } from "@/lib/store";

export const POST = route(async (req, user) => {
  const { caseId, pacing } = (await req.json()) as { caseId?: string; pacing?: string };
  if (!caseId || !liveCase(caseId)) throw new HttpError(404, "Case not found");
  const a = newLiveAttempt(randomUUID(), user.id, caseId, pacing === "directive" ? "directive" : "candidate");
  await store.putDoc("live", a);
  return { id: a.id };
});
