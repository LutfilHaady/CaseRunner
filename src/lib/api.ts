import "server-only";
import { NextResponse } from "next/server";
import { HttpError, loadAttempt } from "./attempts";
import { getCurrentUser } from "./auth";
import type { User } from "./types";

export type IdCtx = { params: Promise<{ id: string }> };

/** Wrap a route handler: resolves the user, maps HttpError to JSON responses. */
export function route<C = unknown>(fn: (req: Request, user: User, ctx: C) => Promise<unknown>) {
  return async (req: Request, ctx: C) => {
    try {
      const user = await getCurrentUser();
      if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
      const out = await fn(req, user, ctx);
      return out instanceof Response ? out : NextResponse.json(out ?? { ok: true });
    } catch (e) {
      if (e instanceof HttpError) return NextResponse.json({ error: e.message }, { status: e.status });
      console.error(e);
      return NextResponse.json({ error: "Server error" }, { status: 500 });
    }
  };
}

export async function attemptFromCtx(ctx: IdCtx, user: User) {
  const { id } = await ctx.params;
  return loadAttempt(id, user);
}
