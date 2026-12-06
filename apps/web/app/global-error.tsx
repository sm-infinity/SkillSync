"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="en">
      <body className="bg-[#F8FAFC] font-sans text-[#172554]">
        <main className="mx-auto flex min-h-screen max-w-xl flex-col items-start justify-center px-6">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#4F46E5]">SkillSync</p>
          <h1 className="mt-3 text-2xl font-semibold">This page couldn’t load</h1>
          <p className="mt-2 text-sm leading-6 text-[#64748B]">The error has been reported. Try loading the page again.</p>
          <button onClick={reset} className="mt-5 rounded-lg bg-[#4F46E5] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#4338CA]">
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
