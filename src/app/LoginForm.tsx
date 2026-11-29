"use client";
import { createBrowserClient } from "@supabase/ssr";
import { useRouter } from "next/navigation";
import { useState } from "react";

const field = "w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-[14px] outline-none focus:border-cr-blue focus:ring-2 focus:ring-cr-blue/20";
const primary = "w-full rounded-full bg-cr-blue py-2.5 text-[14px] font-semibold text-white hover:brightness-110 disabled:opacity-60";

export function LoginForm({ supabase, url, anonKey }: { supabase: boolean; url: string; anonKey: string }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      if (!supabase) {
        const res = await fetch("/api/auth/local", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name }),
        });
        if (!res.ok) throw new Error((await res.json()).error);
        router.push("/dashboard");
        router.refresh();
        return;
      }
      const sb = createBrowserClient(url, anonKey);
      if (mode === "signup") {
        const { data, error } = await sb.auth.signUp({ email, password, options: { data: { name } } });
        if (error) throw error;
        if (!data.session) {
          setMsg("Check your email to confirm your account, then sign in.");
          setMode("signin");
          return;
        }
      } else {
        const { error } = await sb.auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setMsg((err as Error).message || "Sign-in failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-3">
      {(!supabase || mode === "signup") && (
        <input className={field} placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} required={!supabase} />
      )}
      {supabase && (
        <>
          <input className={field} type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <input
            className={field}
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={6}
          />
        </>
      )}
      {msg && <p className="text-[13px] text-red-600">{msg}</p>}
      <button className={primary} disabled={busy} type="submit">
        {busy ? "Please wait…" : supabase && mode === "signup" ? "Create account" : "Continue"}
      </button>
      {supabase && (
        <button
          type="button"
          onClick={() => setMode(mode === "signin" ? "signup" : "signin")}
          className="w-full text-center text-[13px] text-cr-blue hover:underline"
        >
          {mode === "signin" ? "New here? Create an account" : "Have an account? Sign in"}
        </button>
      )}
    </form>
  );
}
