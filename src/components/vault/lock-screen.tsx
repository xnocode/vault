"use client";

import { useRef, useState } from "react";

/**
 * Pure Black Notes lock screen — zero boxes, zero borders, zero glow.
 * Just pure #000, the site's exact container, a calm update line,
 * and a bare password prompt. Press Enter to unlock.
 */
export function LockScreen() {
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password || loading) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/unlock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = (await res.json().catch(() => null)) as
        | { ok?: boolean; error?: string }
        | null;
      if (!res.ok) {
        setPassword("");
        setError(
          res.status === 401
            ? "Sorry, try again."
            : data?.error || "Authentication failed."
        );
        setLoading(false);
        setTimeout(() => inputRef.current?.focus(), 0);
        return;
      }
      window.location.href = "/";
    } catch {
      setError("Network error. Please try again.");
      setLoading(false);
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  };

  return (
    <div
      onClick={() => inputRef.current?.focus()}
      className="min-h-screen min-h-[100dvh] w-full cursor-text bg-black font-mono text-[#d4d4d8]"
    >
      <main className="mx-auto max-w-[56rem] px-6 py-12 sm:px-6 lg:mt-12">
        <header className="mb-10">
          <h1 className="text-[clamp(1.5rem,4.5vw,2rem)] font-bold leading-[1.25] tracking-[-0.025em] text-[#fafafa]">
            xnocode<span className="bn-cursor" aria-hidden="true">~</span>
          </h1>
        </header>

        <p className="max-w-[44ch] text-[0.95rem] leading-[1.7] text-[#a1a1aa]">
          Updates are underway. This site is locked for now and will reopen to
          everyone once recent changes are done.
        </p>

        <form onSubmit={handleSubmit} className="mt-8 flex items-center text-[0.95rem]">
          <label
            htmlFor="vault-password"
            className="shrink-0 whitespace-pre text-[#71717a]"
          >
            {"password: "}
          </label>
          <input
            ref={inputRef}
            id="vault-password"
            type="password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (error) setError(null);
            }}
            disabled={loading}
            autoFocus
            autoComplete="current-password"
            spellCheck={false}
            aria-label="Admin password"
            className="min-w-0 flex-1 bg-transparent text-[#fafafa] caret-[#fafafa] outline-none"
          />
        </form>

        {loading && (
          <p className="mt-2 text-[0.82rem] text-[#71717a]">checking…</p>
        )}
        {error && (
          <p role="alert" className="mt-2 text-[0.82rem] text-[#fca5a5]">
            {error}
          </p>
        )}
      </main>
    </div>
  );
}
