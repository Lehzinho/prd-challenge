"use client";

import { Button } from "@/components/ui/button";

// Share page error state (CLAUDE.md: every screen handles errors). An error boundary does not start
// streaming, so unknown tokens still get a real 404 (see page.tsx).
export default function SharedBookingError({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto max-w-2xl space-y-4 px-4 py-8 sm:px-6">
      <p className="text-sm font-semibold">Lenslink</p>
      <div role="alert" className="space-y-3">
        <p className="text-danger">This booking could not be loaded right now. Please try again in a moment.</p>
        <Button variant="ghost" onClick={reset}>Try again</Button>
      </div>
    </main>
  );
}
