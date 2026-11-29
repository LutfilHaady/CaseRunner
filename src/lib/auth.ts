import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ADMIN_EMAILS, SUPABASE_ANON_KEY, SUPABASE_URL, supabaseEnabled } from "./config";
import type { User } from "./types";

export const LOCAL_COOKIE = "cr_local_user";

export async function supabaseServer() {
  const cookieStore = await cookies();
  return createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Called from a Server Component: cookies are refreshed by src/proxy.ts instead.
        }
      },
    },
  });
}

export function localUserId(name: string) {
  const slug = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "guest";
  return `local-${slug}`;
}

export async function getCurrentUser(): Promise<User | null> {
  if (supabaseEnabled) {
    const sb = await supabaseServer();
    const { data } = await sb.auth.getUser();
    const u = data.user;
    if (!u) return null;
    const email = (u.email ?? "").toLowerCase();
    return {
      id: u.id,
      email,
      name: (u.user_metadata?.name as string) || email.split("@")[0] || "Candidate",
      isAdmin: ADMIN_EMAILS.includes(email),
    };
  }
  const raw = (await cookies()).get(LOCAL_COOKIE)?.value;
  if (!raw) return null;
  try {
    const { name } = JSON.parse(Buffer.from(raw, "base64url").toString("utf8")) as { name: string };
    return { id: localUserId(name), email: "", name, isAdmin: true };
  } catch {
    return null;
  }
}

export async function requireUser(): Promise<User> {
  const u = await getCurrentUser();
  if (!u) redirect("/");
  return u;
}
