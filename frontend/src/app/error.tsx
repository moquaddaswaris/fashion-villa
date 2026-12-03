"use client";

import React from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F4F6F9] px-4 text-center text-[#111418]">
      <div className="max-w-md rounded-2xl border border-dashed border-[#CFD6E0] bg-white p-8 shadow-lg">
        <p className="font-mono-tech text-xs uppercase tracking-widest text-[#A12335]">
          Session Recovered
        </p>
        <h1 className="font-display mt-2 text-3xl font-bold">Something Interrupted This View</h1>
        <p className="mt-2 text-sm text-[#5B626E]">
          {error?.message || "A temporary navigation or network error occurred."}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button variant="outline" onClick={() => window.history.back()}>
            Go Back
          </Button>
          <Button variant="accent" onClick={() => reset()}>
            Retry View
          </Button>
          <Link href="/">
            <Button variant="ghost">Home</Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
