// Server-side configuration. Everything is optional: with no env vars the app
// runs in "local mode" (JSON file store under .data/, name-only sign-in).

export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
export const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";

export const supabaseEnabled = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY && SUPABASE_SERVICE_ROLE_KEY);

export const llmEnabled =
  process.env.LLM_GRADING_ENABLED === "true" && Boolean(process.env.ANTHROPIC_API_KEY);
export const LLM_MODEL = process.env.LLM_MODEL ?? "claude-opus-5-5";

/** Comma-separated admin emails. In local mode every user is an admin. */
export const ADMIN_EMAILS = (process.env.ADMIN_EMAILS ?? "")
  .split(",")
  .map((s) => s.trim().toLowerCase())
  .filter(Boolean);

/** Seconds of grace after a deadline for in-flight submissions */
export const DEADLINE_GRACE_SEC = 5;
