import { redirect } from "next/navigation";
import { getOptionalUser } from "@/lib/dal";
import { roleHome } from "@/lib/permissions";

// Logged in → role home. Anonymous → public photographer list (A1).
export default async function Home() {
  const user = await getOptionalUser();
  redirect(user ? roleHome(user.role) : "/photographers");
}
