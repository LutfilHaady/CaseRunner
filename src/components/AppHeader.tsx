import Link from "next/link";
import { Logo } from "@/components/Logo";
import type { User } from "@/lib/types";
import { SignOutButton } from "./SignOutButton";

export function AppHeader({ user }: { user: User }) {
  return (
    <header className="border-b border-line bg-canvas">
      <div className="mx-auto flex min-h-14 max-w-6xl flex-wrap items-center justify-between gap-x-4 px-4">
        <Link href="/dashboard">
          <Logo />
        </Link>
        <nav className="flex flex-wrap items-center gap-x-5 text-[13.5px] [&>a]:flex [&>a]:min-h-10 [&>a]:items-center">
          <Link href="/dashboard" className="text-muted hover:text-ink">
            Dashboard
          </Link>
          <Link href="/live" className="text-muted hover:text-ink">
            Live cases
          </Link>
          <Link href="/fit" className="text-muted hover:text-ink">
            Fit
          </Link>
          <Link href="/quiet" className="text-muted hover:text-ink">
            Silent drills
          </Link>
          <Link href="/sprints" className="text-muted hover:text-ink">
            Sprints
          </Link>
          {user.isAdmin && (
            <Link href="/admin" className="text-muted hover:text-ink">
              Admin
            </Link>
          )}
          <span className="text-muted">{user.name}</span>
          <SignOutButton />
        </nav>
      </div>
    </header>
  );
}
