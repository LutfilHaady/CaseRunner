import { NextResponse } from "next/server";
import { LOCAL_COOKIE } from "@/lib/auth";
import { supabaseEnabled } from "@/lib/config";

// Local mode sign-in: just a display name, stored in a cookie. Disabled when Supabase is configured.
export async function POST(req: Request) {
  if (supabaseEnabled) return NextResponse.json({ error: "Use Supabase sign-in" }, { status: 400 });
  const { name } = (await req.json()) as { name?: string };
  const clean = (name ?? "").trim().slice(0, 60);
  if (!clean) return NextResponse.json({ error: "Enter your name" }, { status: 400 });
  const res = NextResponse.json({ ok: true });
  res.cookies.set(LOCAL_COOKIE, Buffer.from(JSON.stringify({ name: clean })).toString("base64url"), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
  return res;
}
