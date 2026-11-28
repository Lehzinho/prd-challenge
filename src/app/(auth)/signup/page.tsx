import Link from "next/link";
import { redirect } from "next/navigation";
import { getOptionalUser } from "@/lib/dal";
import { roleHome } from "@/lib/permissions";
import { SignupForm } from "./signup-form";

export default async function SignupPage() {
  const user = await getOptionalUser();
  if (user) redirect(roleHome(user.role));
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="w-full max-w-sm space-y-6 rounded-[var(--radius-card)] border border-border bg-surface p-8">
        <h1 className="text-xl font-semibold">Create your Lenslink account</h1>
        <SignupForm />
        <p className="text-sm text-muted">
          Already have an account?{" "}
          <Link href="/login" className="text-text underline">
            Sign in
          </Link>
        </p>
      </div>
    </main>
  );
}
