import { redirect } from "next/navigation";
import { Logo } from "@/components/Logo";
import { getCurrentUser } from "@/lib/auth";
import { supabaseEnabled } from "@/lib/config";
import { LoginForm } from "./LoginForm";

export default async function Home() {
  if (await getCurrentUser()) redirect("/dashboard");
  return (
    <div className="flex min-h-screen">
      <div className="hidden w-[46%] flex-col justify-between bg-surface-dark p-12 text-on-dark lg:flex">
        <Logo dark />
        <div>
          <h1 className="text-4xl font-semibold leading-tight">
            Practice the chatbot case
            <br />
            under real test conditions.
          </h1>
          <ul className="mt-8 space-y-3 text-[15px] text-on-dark/70">
            <li>• One business case, 8–10 sequential questions, 35-minute timer</li>
            <li>• Exhibits, numeric answers, rankings and written reasoning</li>
            <li>• A final 60-second spoken recommendation — one attempt, no webcam needed</li>
            <li>• Review mode with weighted scores and worked solutions</li>
          </ul>
        </div>
        <p className="text-[12px] text-muted">Original practice cases. Not affiliated with any consulting firm.</p>
      </div>
      <div className="flex flex-1 items-center justify-center p-8">
        <div className="w-full max-w-sm">
          <div className="mb-8 lg:hidden">
            <Logo />
          </div>
          <h2 className="text-2xl font-semibold">Sign in</h2>
          <p className="mt-1 text-sm text-muted">
            {supabaseEnabled ? "Use your email and password." : "Local mode: enter a name to keep your attempts separate."}
          </p>
          <div className="mt-6">
            <LoginForm
              supabase={supabaseEnabled}
              url={process.env.NEXT_PUBLIC_SUPABASE_URL ?? ""}
              anonKey={process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? ""}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
