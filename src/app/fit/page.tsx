import { AppHeader } from "@/components/AppHeader";
import { requireUser } from "@/lib/auth";
import type { Story } from "@/lib/fit/types";
import { store } from "@/lib/store";
import { FitDrill } from "./FitDrill";
import { StoryBank } from "./StoryBank";

export const dynamic = "force-dynamic";

export default async function FitPage() {
  const user = await requireUser();
  const stories = await store.listDocs<Story>("story", user.id);
  return (
    <div className="min-h-screen">
      <AppHeader user={user} />
      <main className="mx-auto max-w-5xl px-4 py-8">
        <h1 className="text-3xl">Fit practice</h1>
        <h2 className="mt-6 mb-3 text-xl">Probe drill</h2>
        <FitDrill stories={stories} />
        <h2 className="mt-10 mb-3 text-xl">Story bank</h2>
        <StoryBank stories={stories} />
      </main>
    </div>
  );
}
