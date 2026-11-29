import { AppHeader } from "@/components/AppHeader";
import { requireUser } from "@/lib/auth";
import { store } from "@/lib/store";
import { AdminEditor } from "./AdminEditor";

export const dynamic = "force-dynamic";

export default async function Admin() {
  const user = await requireUser();
  if (!user.isAdmin)
    return (
      <div className="min-h-screen">
        <AppHeader user={user} />
        <p className="mx-auto max-w-3xl px-6 py-10 text-gray-600">Admins only. Add your email to ADMIN_EMAILS.</p>
      </div>
    );
  const cases = await store.listCases();
  return (
    <div className="min-h-screen">
      <AppHeader user={user} />
      <main className="mx-auto max-w-6xl px-6 py-8">
        <h1 className="text-2xl font-semibold">Case admin</h1>
        <p className="mt-1 text-sm text-gray-500">Add or edit cases with the form and JSON editor, or upload a case JSON file.</p>
        <AdminEditor initialCases={cases} />
      </main>
    </div>
  );
}
