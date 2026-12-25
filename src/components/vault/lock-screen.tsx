"use client";

import { useState } from "react";
import { Lock } from "lucide-react";

/**
 * Purely decorative, blurred skeleton echoing the Black Notes layout.
 * Contains ZERO real note titles or private vault content.
 */
function BlurredVaultBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 overflow-hidden select-none bg-black"
    >
      {/* Subtle monochrome digital dot grid */}
      <div
        className="absolute inset-0 opacity-[0.16]"
        style={{
          backgroundImage:
            "radial-gradient(rgba(255,255,255,0.28) 1px, transparent 1px)",
          backgroundSize: "24px 24px",
        }}
      />

      {/* Blurred ghost layout mirroring the real site structure */}
      <div className="mx-auto flex h-full max-w-[56rem] flex-col px-6 py-12 blur-[7px] opacity-35">
        {/* Ghost header */}
        <div className="mb-10">
          <div className="flex items-baseline justify-between">
            <div className="h-7 w-36 rounded bg-white/80" />
            <div className="h-3.5 w-8 rounded bg-white/30" />
          </div>
          <div className="mt-3 flex gap-4">
            <div className="h-3 w-12 rounded bg-white/35" />
            <div className="h-3 w-14 rounded bg-white/25" />
            <div className="h-3 w-12 rounded bg-white/25" />
          </div>
        </div>

        {/* Ghost two-column editorial body */}
        <div className="flex flex-1 flex-col gap-10 lg:flex-row">
          <div className="flex-[2] space-y-6">
            <div className="space-y-2.5">
              <div className="h-3.5 w-full rounded bg-white/30" />
              <div className="h-3.5 w-11/12 rounded bg-white/25" />
              <div className="h-3.5 w-4/5 rounded bg-white/20" />
            </div>

            <div className="space-y-2 border-l-2 border-white/20 pl-3 pt-2">
              <div className="h-3 w-44 rounded bg-white/25" />
              <div className="h-3 w-52 rounded bg-white/20" />
              <div className="h-3 w-36 rounded bg-white/20" />
            </div>

            <div className="flex gap-5 border-b border-white/15 pb-2 pt-2">
              <div className="h-3 w-8 rounded bg-white/50" />
              <div className="h-3 w-10 rounded bg-white/25" />
              <div className="h-3 w-10 rounded bg-white/25" />
            </div>

            <div className="space-y-3 pt-2">
              {[72, 58, 84, 66, 78, 50, 69, 62].map((w, i) => (
                <div key={i} className="flex items-center gap-4">
                  <div className="h-2.5 w-12 rounded bg-white/20" />
                  <div
                    className="h-3 rounded bg-white/30"
                    style={{ width: `${w}%` }}
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="hidden flex-1 lg:block">
            <div className="aspect-square w-full rounded-full bg-white/[0.12] ring-1 ring-white/20" />
          </div>
        </div>
      </div>

      {/* Soft dark vignette for crisp foreground contrast */}
      <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-black/45 to-black/80" />
    </div>
  );
}

export function LockScreen() {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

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
        setError(data?.error || "Incorrect password.");
        setLoading(false);
        return;
      }
      window.location.href = "/";
    } catch {
      setError("Network error. Please try again.");
      setLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-screen min-h-[100dvh] w-full items-center justify-center overflow-hidden bg-black px-4 font-mono text-[var(--fg)]">
      <BlurredVaultBackdrop />

      <div className="relative z-10 w-full max-w-[26rem] rounded-md border border-white/15 bg-black/55 p-6 sm:p-7 backdrop-blur-xl shadow-2xl">
        <div className="mb-5 flex items-center justify-between border-b border-white/10 pb-3.5">
          <span className="text-[1.15rem] font-bold tracking-[-0.02em] text-[var(--fg-strong)]">
            xnocode<span className="bn-cursor" aria-hidden="true">~</span>
          </span>
          <span className="inline-flex items-center gap-1.5 text-[0.72rem] uppercase tracking-[0.14em] text-[var(--fg-dim)]">
            <Lock className="h-3 w-3" />
            locked
          </span>
        </div>

        <p className="mb-6 text-[0.86rem] leading-[1.65] text-[var(--fg-mid)]">
          This site is currently locked while updates are underway. It will
          reopen to everyone once the recent changes are done.
        </p>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="relative">
            <input
              type="password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (error) setError(null);
              }}
              placeholder="admin password"
              aria-label="Admin password"
              autoFocus
              autoComplete="current-password"
              className="h-10 w-full rounded-md border border-white/15 bg-white/[0.04] px-3.5 font-mono text-[0.88rem] text-[var(--fg-strong)] outline-none transition-colors placeholder:text-[var(--fg-faint)] focus:border-white/45 focus:bg-white/[0.07]"
            />
          </div>

          {error && (
            <p
              role="alert"
              className="text-[0.78rem] text-[#fca5a5]"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading || !password}
            className="h-10 w-full cursor-pointer rounded-md border border-white/20 bg-white/[0.92] font-mono text-[0.85rem] font-semibold text-black transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {loading ? "checking…" : "unlock"}
          </button>
        </form>
      </div>
    </div>
  );
}
