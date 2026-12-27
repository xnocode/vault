/**
 * Copyright (c) 2026 xnocode. All rights reserved.
 * Source-Available License applies. See LICENSE file in repository root.
 */
import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[72ch] flex-col justify-center px-6 py-16">
      <div className="bn-home-top">
        <Link href="/" className="bn-site-title">
          xnocode
          <span className="bn-cursor" aria-hidden="true">
            ~
          </span>
        </Link>
        <span className="bn-current-path">~/404</span>
      </div>

      <h1 className="mt-10 font-mono text-2xl font-bold tracking-tight text-[var(--fg-strong)]">
        404
      </h1>
      <p className="mt-3 max-w-[46ch] font-mono text-[0.92rem] leading-relaxed text-[var(--fg-dim)]">
        This note does not exist or may have been moved.
      </p>

      <div className="mt-8 font-mono text-[0.85rem]">
        <Link href="/" className="note-action">
          ← back to notes
        </Link>
      </div>
    </main>
  );
}
