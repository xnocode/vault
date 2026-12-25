"use client";

import { useEffect } from "react";
import { clearGardenCachesAndReload } from "@/components/vault/pwa";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Garden global critical error:", error);
  }, [error]);

  return (
    <html lang="en" className="dark">
      <body className="flex min-h-screen items-center justify-center bg-black px-4 font-mono text-[#d4d4d8]">
        <div className="mx-auto max-w-md rounded-md border border-[#262626] bg-[#0d0d0d] p-8 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded border border-[#404040] bg-[#171717] text-[#fafafa]">
            ~
          </div>
          <h2 className="text-xl font-bold tracking-tight text-[#fafafa]">
            Vault Temporarily Unavailable
          </h2>
          <p className="mt-3 text-sm text-[#71717a] leading-relaxed">
            A critical error occurred while loading the application shell.
          </p>
          <div className="mt-6 flex flex-col gap-3">
            <button
              type="button"
              onClick={() => reset()}
              className="inline-flex w-full items-center justify-center rounded-md bg-[#fafafa] px-4 py-2.5 text-xs font-semibold text-black transition-opacity hover:opacity-90"
            >
              Try Again
            </button>
            <button
              type="button"
              onClick={() => clearGardenCachesAndReload()}
              className="inline-flex w-full items-center justify-center rounded-md border border-[#262626] bg-transparent px-4 py-2.5 text-xs font-semibold text-[#d4d4d8] hover:border-[#a1a1aa]"
            >
              Clear Cache &amp; Fresh Reload
            </button>
          </div>
        </div>
      </body>
    </html>
  );
}
