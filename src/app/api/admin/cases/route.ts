import { HttpError } from "@/lib/attempts";
import { route } from "@/lib/api";
import { validateCase } from "@/lib/cases";
import { store } from "@/lib/store";
import type { CaseDef } from "@/lib/types";

export const GET = route(async (_req, user) => {
  if (!user.isAdmin) throw new HttpError(403, "Admins only");
  return { cases: await store.listCases() };
});

export const PUT = route(async (req, user) => {
  if (!user.isAdmin) throw new HttpError(403, "Admins only");
  const body = (await req.json()) as unknown;
  const errors = validateCase(body);
  if (errors.length) return Response.json({ error: "Validation failed", errors }, { status: 400 });
  await store.upsertCase(body as CaseDef);
  return { ok: true };
});

export const DELETE = route(async (req, user) => {
  if (!user.isAdmin) throw new HttpError(403, "Admins only");
  const id = new URL(req.url).searchParams.get("id");
  if (!id) throw new HttpError(400, "id required");
  await store.deleteCase(id);
  return { ok: true };
});
