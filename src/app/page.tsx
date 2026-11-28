import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/dal";
import { roleHome } from "@/lib/permissions";

// Logged in → role home. Anonymous → /login (spec 02 changes this to /photographers).
export default async function Home() {
  const user = await getCurrentUser();
  redirect(roleHome(user.role));
}
