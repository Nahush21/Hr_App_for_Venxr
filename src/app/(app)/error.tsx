"use client";

import { useEffect } from "react";
import Link from "next/link";
import { RotateCw, TriangleAlert } from "lucide-react";
import { Button, Card } from "@/components/ui";

// Shown instead of the browser's blank "Application error" when a screen or a form fails.
// The usual cause is a page left open across a new release, so a full reload fixes it.
export default function AppError({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => console.error(error), [error]);

  return (
    <Card className="mt-6 flex flex-col items-center gap-3 px-6 py-8 text-center">
      <span className="flex size-12 items-center justify-center rounded-full bg-amber/25 text-[#7a5a00]">
        <TriangleAlert className="size-6" strokeWidth={2} />
      </span>
      <h1 className="font-heading text-xl font-bold text-navy">Something went wrong</h1>
      <p className="text-sm text-graphite/70">
        The app may have been updated while this page was open. Reload to get the latest version, then try again. Nothing you were saving was half-done.
      </p>
      <Button type="button" onClick={() => window.location.reload()} className="w-full">
        <RotateCw className="size-4" strokeWidth={2} /> Reload
      </Button>
      <Link href="/" className="text-sm font-medium text-navy underline">
        Go to Home
      </Link>
      {error.digest && <p className="text-xs text-graphite/50">Error reference: {error.digest}</p>}
    </Card>
  );
}
