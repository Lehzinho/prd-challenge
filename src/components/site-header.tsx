import Link from "next/link";
import { logout } from "@/features/auth/actions";
import type { Role } from "@/lib/session-token";

const navByRole: Record<Role, { href: string; label: string }[]> = {
  PHOTOGRAPHER: [
    { href: "/dashboard", label: "Dashboard" },
    { href: "/dashboard/profile", label: "Profile" },
    { href: "/dashboard/availability", label: "Availability" },
    { href: "/outbox", label: "Outbox" },
  ],
  CLIENT: [
    { href: "/photographers", label: "Photographers" },
    { href: "/bookings", label: "My bookings" },
    { href: "/outbox", label: "Outbox" },
  ],
};

type HeaderUser = { name: string; role: Role } | null;

export function SiteHeader({ user }: { user: HeaderUser }) {
  return (
    <header className="border-b border-border bg-surface">
      <nav className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3 text-sm sm:px-6">
        <Link href="/" className="font-semibold">Lenslink</Link>
        {user ? (
          <>
            {navByRole[user.role].map((item) => (
              <Link key={item.href} href={item.href} className="hover:underline">{item.label}</Link>
            ))}
            <span className="ml-auto text-muted">
              {user.name} · {user.role.toLowerCase()}
            </span>
            <form action={logout}>
              <button className="text-muted hover:text-text" type="submit">Log out</button>
            </form>
          </>
        ) : (
          <>
            <Link href="/photographers" className="hover:underline">Photographers</Link>
            <Link href="/login" className="ml-auto hover:underline">Log in</Link>
            <Link href="/signup" className="hover:underline">Sign up</Link>
          </>
        )}
      </nav>
    </header>
  );
}
