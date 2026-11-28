import Link from "next/link";
import { listCities, listPhotographers } from "@/features/profiles/service";
import { formatBRL } from "@/lib/money";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

// Public (AUTH-PUB). B2: sorted by name, filter by city.
export default async function PhotographersPage({ searchParams }: { searchParams: Promise<{ city?: string }> }) {
  const { city: rawCity } = await searchParams;
  const city = typeof rawCity === "string" && rawCity.trim() ? rawCity.trim() : undefined;
  const [photographers, cities] = await Promise.all([listPhotographers(city), listCities()]);

  return (
    <section className="space-y-6">
      <h1 className="text-2xl font-semibold">Photographers</h1>
      <form method="get" className="flex flex-wrap items-end gap-3">
        <div className="space-y-1">
          <label htmlFor="city" className="block text-sm font-medium">City</label>
          <select id="city" name="city" defaultValue={city ?? ""} className="rounded-md border border-border bg-surface px-3 py-2 text-sm">
            <option value="">All cities</option>
            {cities.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
        <Button type="submit" variant="ghost">Filter</Button>
      </form>

      {photographers.length === 0 ? (
        <Card><p className="text-muted">No photographers match. Try another city.</p></Card>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {photographers.map((p) => (
            <li key={p.id}>
              <Link href={`/photographers/${p.id}`} className="block focus-visible:outline-2 focus-visible:outline-primary">
                <Card>
                  <h2 className="text-lg font-semibold">{p.name}</h2>
                  <p className="text-sm text-muted">{p.profile?.city}</p>
                  <p className="mt-2 text-sm">
                    {p.profile ? formatBRL(p.profile.hourlyRateCents) : ""} / hour ·{" "}
                    {p.profile?.sessionLengths.map((m) => `${m / 60}h`).join(", ")}
                  </p>
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
