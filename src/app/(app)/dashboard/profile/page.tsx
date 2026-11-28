import Link from "next/link";
import { requirePhotographer } from "@/lib/dal";
import { getOwnProfile } from "@/features/profiles/service";
import { Card } from "@/components/ui/card";
import { ProfileForm } from "./profile-form";

export default async function ProfilePage() {
  const user = await requirePhotographer();
  const { name, profile, listed } = await getOwnProfile(user);
  const initial = {
    name,
    city: profile?.city ?? "",
    bio: profile?.bio ?? "",
    // Shown in reais with a comma, as typed in Brazil (A14).
    hourlyRate: profile ? (profile.hourlyRateCents / 100).toFixed(2).replace(".", ",") : "",
    sessionLengths: (profile?.sessionLengths ?? []).join(","),
  };
  return (
    <section className="space-y-6">
      <h1 className="text-2xl font-semibold">Your profile</h1>
      <Card>
        {listed ? (
          <p>
            Your profile is listed.{" "}
            <Link href={`/photographers/${user.id}`} className="underline">See your public page</Link>
          </p>
        ) : (
          <p className="text-warning">
            Not listed yet. Save this profile and add at least one weekly window in{" "}
            <Link href="/dashboard/availability" className="underline">Availability</Link>.
          </p>
        )}
      </Card>
      <Card>
        <ProfileForm initial={initial} />
      </Card>
    </section>
  );
}
