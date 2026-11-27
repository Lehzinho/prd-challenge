import { LoginForm } from "./login-form";

export default function LoginPage() {
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="w-full max-w-sm space-y-6 rounded-[var(--radius-card)] border border-border bg-surface p-8">
        <h1 className="text-xl font-semibold">Sign in</h1>
        <LoginForm />
      </div>
    </main>
  );
}
