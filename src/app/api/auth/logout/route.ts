import { NextResponse } from "next/server";
import { LOCAL_COOKIE, supabaseServer } from "@/lib/auth";
import { supabaseEnabled } from "@/lib/config";

export async function POST() {
  if (supabaseEnabled) await (await supabaseServer()).auth.signOut();
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(LOCAL_COOKIE);
  return res;
}
