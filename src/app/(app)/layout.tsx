import Link from "next/link";
import { getCurrentUser } from "@/lib/dal";
import { roleHome } from "@/lib/permissions";
import { logout } from "@/features/auth/actions";

const navByRole = {
  PHOTOGRAPHER: [{ href: "/dashboard", label: "Dashboard" }],
  CLIENT: [{ href: "/bookings", label: "My bookings" }],
} as const;

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  return (
    <div className="min-h-screen">
      <header className="border-b border-border bg-surface">
        <nav className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3 text-sm sm:px-6">
          <Link href={roleHome(user.role)} className="font-semibold">Lenslink</Link>
          {navByRole[user.role].map((item) => (
            <Link key={item.href} href={item.href} className="hover:underline">{item.label}</Link>
          ))}
          <span className="ml-auto text-muted">
            {user.name} · {user.role.toLowerCase()}
          </span>
          <form action={logout}>
            <button className="text-muted hover:text-text" type="submit">Log out</button>
          </form>
        </nav>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">{children}</main>
    </div>
  );
}
