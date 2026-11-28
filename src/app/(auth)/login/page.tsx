import Link from "next/link";
import { redirect } from "next/navigation";
import { getOptionalUser } from "@/lib/dal";
import { roleHome } from "@/lib/permissions";
import { LoginForm } from "./login-form";

export default async function LoginPage() {
  const user = await getOptionalUser();
  if (user) redirect(roleHome(user.role));
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="w-full max-w-sm space-y-6 rounded-[var(--radius-card)] border border-border bg-surface p-8">
        <h1 className="text-xl font-semibold">Sign in to Lenslink</h1>
        <LoginForm />
        <p className="text-sm text-muted">
          No account?{" "}
          <Link href="/signup" className="text-text underline">
            Create one
          </Link>
        </p>
      </div>
    </main>
  );
}
