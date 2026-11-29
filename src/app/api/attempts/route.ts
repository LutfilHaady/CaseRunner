import { createAttempt, HttpError } from "@/lib/attempts";
import { route } from "@/lib/api";

export const POST = route(async (req, user) => {
  const { caseId } = (await req.json()) as { caseId?: string };
  if (!caseId) throw new HttpError(400, "caseId required");
  const a = await createAttempt(user, caseId);
  return { id: a.id, status: a.status };
});
