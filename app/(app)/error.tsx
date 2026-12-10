"use client";

import Link from "next/link";
import { useEffect } from "react";

export default function AuthenticatedError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Authenticated page error", error);
  }, [error]);

  return (
    <div className="flex min-h-[60dvh] items-center">
      <section className="max-w-lg space-y-3" role="alert">
        <h1 className="text-[length:var(--text-2xl)] leading-tight text-ink">This page did not load</h1>
        <p className="text-sm text-muted">
          Nothing you saved has been lost. Try again, or go back to the dashboard and continue from there.
        </p>
        <div className="flex flex-wrap gap-2 pt-2">
          <button type="button" onClick={() => reset()} className="btn-primary">
            Try again
          </button>
          <Link href="/dashboard" className="btn-secondary">
            Go to dashboard
          </Link>
        </div>
      </section>
    </div>
  );
}
