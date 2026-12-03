"use client";

import React from "react";
import Link from "next/link";
import { AppShell } from "@/components/app-shell";
import { Button } from "@/components/ui/button";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <AppShell>
      <div className="mx-auto max-w-lg py-12 text-center">
        <div className="rounded-2xl border border-dashed border-[#CFD6E0] bg-white p-8 shadow-md">
          <p className="font-mono-tech text-xs uppercase tracking-widest text-[#A12335]">
            StitchVilla Recovery
          </p>
          <h2 className="font-display mt-2 text-2xl font-bold">Unable to Render This Screen</h2>
          <p className="mt-2 text-sm text-[#5B626E]">
            {error?.message || "Please retry or return to the dashboard."}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button variant="outline" onClick={() => window.history.back()}>
              Go Back
            </Button>
            <Button variant="accent" onClick={() => reset()}>
              Retry
            </Button>
            <Link href="/app">
              <Button>Dashboard</Button>
            </Link>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
