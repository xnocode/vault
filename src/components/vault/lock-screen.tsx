"use client";

import { useState } from "react";
import { ArrowRight, Lock, Loader2 } from "lucide-react";

/**
 * Lightly-frosted preview echoing the real site layout behind the glass card.
 * Uses only decorative layout blocks and the dotted-sphere image — zero private text.
 */
function FrostedSitePreview() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 overflow-hidden select-none bg-[#020203]"
    >
      {/* Soft ambient monochrome glow behind the glass */}
      <div
        className="absolute left-1/2 top-[15%] h-[32rem] w-[32rem] -translate-x-1/2 rounded-full opacity-[0.18] blur-[110px]"
        style={{
          background:
            "radial-gradient(circle, rgba(255,255,255,0.55) 0%, rgba(161,161,170,0.2) 45%, transparent 72%)",
        }}
      />

      {/* Lightly blurred real-proportion site silhouette (clearly recognizable) */}
      <div className="mx-auto flex h-full max-w-[56rem] flex-col px-6 py-12 opacity-65 blur-[2.5px] sm:px-10">
        {/* Header */}
        <div className="mb-10">
          <div className="flex items-baseline justify-between">
            <span className="font-mono text-[1.85rem] font-bold tracking-[-0.03em] text-zinc-100">
              xnocode<span className="ml-1 font-normal text-zinc-500">~</span>
            </span>
            <span className="font-mono text-sm text-zinc-500">~</span>
          </div>
          <div className="mt-2 flex gap-5 font-mono text-sm text-zinc-500">
            <span className="text-zinc-200 underline underline-offset-4">
              notes
            </span>
            <span>photos</span>
            <span>github</span>
          </div>
        </div>

        {/* Two-column body mirroring the real homepage */}
        <div className="flex flex-1 flex-col gap-10 lg:flex-row">
          <div className="flex-[2] space-y-7">
            {/* Bio placeholder lines */}
            <div className="space-y-2.5">
              <div className="h-3.5 w-[94%] rounded-full bg-zinc-400/45" />
              <div className="h-3.5 w-[86%] rounded-full bg-zinc-400/35" />
              <div className="h-3.5 w-[64%] rounded-full bg-zinc-400/30" />
            </div>

            {/* # now section */}
            <div className="space-y-2.5">
              <div className="flex items-baseline justify-between">
                <span className="font-mono text-sm font-bold text-zinc-200">
                  <span className="font-normal text-zinc-600"># </span>now
                </span>
                <span className="font-mono text-xs text-zinc-600">~/now</span>
              </div>
              <div className="space-y-2 border-l-2 border-zinc-800 pl-3">
                <div className="h-2.5 w-48 rounded-full bg-zinc-400/35" />
                <div className="h-2.5 w-40 rounded-full bg-zinc-400/30" />
                <div className="h-2.5 w-32 rounded-full bg-zinc-400/25" />
              </div>
            </div>

            {/* Filter tabs */}
            <div className="flex gap-5 border-b border-zinc-800 pb-2 font-mono text-sm">
              <span className="border-b-2 border-zinc-200 pb-2 text-zinc-200 -mb-[9px]">
                all
              </span>
              <span className="text-zinc-500">posts</span>
              <span className="text-zinc-500">notes</span>
            </div>

            {/* Year list silhouette */}
            <div className="space-y-3 pt-1">
              <div className="font-mono text-sm font-bold text-zinc-200">
                <span className="font-normal text-zinc-600"># </span>2026
              </div>
              {[76, 60, 84, 68, 74, 52, 65, 58].map((w, i) => (
                <div key={i} className="flex items-center gap-5">
                  <div className="h-2.5 w-12 rounded-full bg-zinc-600/50" />
                  <div
                    className="h-3 rounded-full bg-zinc-300/35"
                    style={{ width: `${w}%` }}
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Right column: real dotted-sphere artwork */}
          <div className="hidden flex-1 lg:block">
            <img
              src="/portrait.jpg"
              alt=""
              draggable={false}
              className="h-auto w-full rounded opacity-85"
            />
          </div>
        </div>
      </div>

      {/* Gentle dark tint so the liquid glass card pops cleanly */}
      <div className="absolute inset-0 bg-gradient-to-b from-black/35 via-black/30 to-black/65" />
    </div>
  );
}

/**
 * Apple-inspired frosted dark glass lock screen.
 * Pure monochrome depth with a single macOS-style pill password input.
 */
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
    <div className="relative flex min-h-screen min-h-[100dvh] w-full items-center justify-center overflow-hidden bg-[#020203] px-5 font-sans text-zinc-100">
      <FrostedSitePreview />

      {/* Apple Liquid Glass Lock Card */}
      <main className="relative z-10 flex w-full max-w-[23.5rem] flex-col items-center rounded-[2rem] border border-white/[0.14] bg-black/45 px-7 py-10 text-center shadow-[0_32px_80px_-20px_rgba(0,0,0,0.9),inset_0_1px_0_0_rgba(255,255,255,0.18)] backdrop-blur-xl sm:px-9 sm:py-11">
        {/* Minimal lock medallion */}
        <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-full border border-white/[0.16] bg-white/[0.08] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.2)]">
          <Lock className="h-[18px] w-[18px] text-white/90" strokeWidth={1.75} />
        </div>

        {/* Title */}
        <h1 className="text-[1.45rem] font-semibold tracking-[-0.035em] text-white">
          xnocode
        </h1>

        {/* Calm update notice */}
        <p className="mt-2.5 max-w-[18.5rem] text-[0.84rem] leading-[1.6] text-zinc-300/85">
          Updates are underway. The site will reopen to everyone once recent
          changes are complete.
        </p>

        {/* macOS-style pill password field with inline submit arrow */}
        <form onSubmit={handleSubmit} className="mt-7 w-full">
          <div className="group relative flex items-center rounded-full border border-white/[0.16] bg-white/[0.08] p-1.5 transition-all duration-200 focus-within:border-white/[0.38] focus-within:bg-white/[0.12] focus-within:shadow-[0_0_0_4px_rgba(255,255,255,0.06)]">
            <input
              type="password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Enter Password"
              aria-label="Admin password"
              autoFocus
              autoComplete="current-password"
              className="h-9 min-w-0 flex-1 bg-transparent pl-4 pr-2 text-[0.88rem] tracking-[0.02em] text-white outline-none placeholder:text-zinc-400"
            />
            <button
              type="submit"
              disabled={loading || !password}
              aria-label="Unlock"
              className="flex h-9 w-9 flex-shrink-0 cursor-pointer items-center justify-center rounded-full bg-white text-black transition-all duration-200 hover:scale-[1.04] hover:bg-zinc-200 active:scale-95 disabled:cursor-not-allowed disabled:bg-white/15 disabled:text-white/40 disabled:hover:scale-100"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2} />
              ) : (
                <ArrowRight className="h-4 w-4" strokeWidth={2.2} />
              )}
            </button>
          </div>

          <div className="mt-3 min-h-[1.2rem]">
            {error && (
              <p
                role="alert"
                className="text-[0.76rem] font-medium text-red-300/90"
              >
                {error}
              </p>
            )}
          </div>
        </form>

        {/* Quiet status caption */}
        <p className="mt-4 text-[0.72rem] tracking-[0.04em] text-zinc-400/80">
          admin access only
        </p>
      </main>
    </div>
  );
}
