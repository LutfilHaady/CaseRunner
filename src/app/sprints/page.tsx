import { AppHeader } from "@/components/AppHeader";
import { requireUser } from "@/lib/auth";
import { Sprint } from "./Sprint";

export const dynamic = "force-dynamic";

export default async function SprintsPage() {
  const user = await requireUser();
  return (
    <div className="min-h-screen">
      <AppHeader user={user} />
      <main className="mx-auto max-w-3xl px-4 py-8">
        <h1 className="text-3xl">Maths sprints</h1>
        <p className="mt-1 mb-4 text-sm text-muted">Paper only. Say the set-up, then calculate. Answers within 0.5% count.</p>
        <Sprint />
      </main>
    </div>
  );
}
