import type { NextRequest } from "next/server";
import { getCalendarFeed } from "@/features/calendar/service";

// Spec 10 (S1): private iCalendar feed. Public by token (AUTH-PUB); no session. `?download=1` saves a file.
export async function GET(req: NextRequest, ctx: RouteContext<"/api/calendar/[token]">) {
  const { token } = await ctx.params;
  const ics = await getCalendarFeed(token);
  if (!ics) return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });

  const download = req.nextUrl.searchParams.get("download") === "1";
  return new Response(ics, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="lenslink.ics"`,
      "Cache-Control": "no-store",
    },
  });
}
