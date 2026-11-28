"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

// Spec 07 (A5): the share link with a copy button. The absolute URL is built at click time, so the
// server render and the browser render match.
export function CopyLink({ path }: { path: string }) {
  const [copied, setCopied] = useState<"idle" | "done" | "failed">("idle");

  async function copy() {
    try {
      await navigator.clipboard.writeText(new URL(path, window.location.href).toString());
      setCopied("done");
    } catch {
      setCopied("failed");
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <a href={path} className="break-all underline">{path}</a>
      <Button type="button" variant="ghost" onClick={copy}>Copy link</Button>
      {copied === "failed" ? (
        <span role="alert" className="text-danger">
          Could not copy. Long-press or right-click the link and choose &ldquo;Copy link address&rdquo;.
        </span>
      ) : (
        <span aria-live="polite" className="text-success">{copied === "done" ? "Link copied." : ""}</span>
      )}
    </div>
  );
}
