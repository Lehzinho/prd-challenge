import { NextResponse, type NextRequest } from "next/server";
import { decrypt, SESSION_COOKIE } from "@/lib/session-token";

// Optimistic redirect only (cookie check, no DB). Real checks are in src/lib/dal.ts.
// Public routes are added by the spec that creates them (ASSUMPTIONS AUTH-PUB).
// Logged-in users on /login or /signup are sent home by those pages (they check the DB),
// so a stale cookie for a deleted user cannot cause a redirect loop.
const PUBLIC_ROUTES = ["/", "/login", "/signup", "/photographers"];
// "/booking/" (share page, spec 07) is public; "/bookings" (the client's own list) is not: different path.
const PUBLIC_PREFIXES = ["/photographers/", "/booking/"];

export default async function proxy(req: NextRequest) {
  const path = req.nextUrl.pathname;
  if (PUBLIC_ROUTES.includes(path) || PUBLIC_PREFIXES.some((p) => path.startsWith(p))) {
    return NextResponse.next();
  }

  const session = await decrypt(req.cookies.get(SESSION_COOKIE)?.value);
  if (!session?.userId) {
    return NextResponse.redirect(new URL("/login", req.nextUrl));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:png|svg|jpg|ico)$).*)"],
};
