"use client";

import { Button } from "@/components/ui/button";

export default function AppError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div role="alert" className="space-y-4">
      <p className="text-danger">Something went wrong. Please try again.</p>
      <Button variant="ghost" onClick={reset}>
        Try again
      </Button>
    </div>
  );
}
