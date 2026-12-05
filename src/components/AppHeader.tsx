import Link from "next/link";
import { Logo } from "@/components/Logo";
import type { User } from "@/lib/types";
import { SignOutButton } from "./SignOutButton";

export function AppHeader({ user }: { user: User }) {
  return (
    <header className="border-b border-gray-200 bg-white">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-6">
        <Link href="/dashboard">
          <Logo />
        </Link>
        <nav className="flex items-center gap-5 text-[13.5px]">
          <Link href="/dashboard" className="text-gray-600 hover:text-cr-ink">
            Dashboard
          </Link>
          <Link href="/live" className="text-gray-600 hover:text-cr-ink">
            Live cases
          </Link>
          <Link href="/fit" className="text-gray-600 hover:text-cr-ink">
            Fit
          </Link>
          <Link href="/sprints" className="text-gray-600 hover:text-cr-ink">
            Sprints
          </Link>
          {user.isAdmin && (
            <Link href="/admin" className="text-gray-600 hover:text-cr-ink">
              Admin
            </Link>
          )}
          <span className="text-gray-400">{user.name}</span>
          <SignOutButton />
        </nav>
      </div>
    </header>
  );
}
