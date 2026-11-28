import { getOptionalUser } from "@/lib/dal";
import { SiteHeader } from "@/components/site-header";

// Public pages (ASSUMPTIONS A1, AUTH-PUB): no login needed; header adapts to the visitor.
export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const user = await getOptionalUser();
  return (
    <div className="min-h-screen">
      <SiteHeader user={user} />
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">{children}</main>
    </div>
  );
}
