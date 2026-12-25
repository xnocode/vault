"use client";

import { useState } from "react";
import { ArrowRight, Lock, Loader2 } from "lucide-react";

/**
 * Apple-inspired frosted dark glass lock screen.
 * Uses pure monochrome depth, subtle ambient glow, and a single pill password input.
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
    <div className="relative flex min-h-screen min-h-[100dvh] w-full items-center justify-center overflow-hidden bg-[#030304] px-5 font-sans text-zinc-100">
      {/* Ambient Apple-style soft monochrome light orbs (no harsh grid/boxes) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden select-none"
      >
        <div
          className="absolute left-1/2 top-[18%] h-[34rem] w-[34rem] -translate-x-1/2 rounded-full opacity-[0.20] blur-[120px]"
          style={{
            background:
              "radial-gradient(circle, rgba(255,255,255,0.65) 0%, rgba(161,161,170,0.22) 45%, transparent 72%)",
          }}
        />
        <div
          className="absolute bottom-[-10%] left-[22%] h-[28rem] w-[28rem] rounded-full opacity-[0.11] blur-[130px]"
          style={{
            background:
              "radial-gradient(circle, rgba(212,212,216,0.5) 0%, rgba(82,82,91,0.18) 55%, transparent 75%)",
          }}
        />
        <div
          className="absolute right-[18%] top-[52%] h-[24rem] w-[24rem] rounded-full opacity-[0.09] blur-[120px]"
          style={{
            background:
              "radial-gradient(circle, rgba(244,244,245,0.45) 0%, transparent 70%)",
          }}
        />

        {/* Delicate soft film grain */}
        <div
          className="absolute inset-0 opacity-[0.04]"
          style={{
            backgroundImage:
              "radial-gradient(rgba(255,255,255,0.8) 0.5px, transparent 0.5px)",
            backgroundSize: "18px 18px",
          }}
        />

        {/* Subtle centered ghost typography hinting at the brand behind glass */}
        <div className="absolute inset-0 flex items-center justify-center opacity-[0.035] blur-[2px]">
          <span className="text-[clamp(6rem,18vw,14rem)] font-semibold tracking-[-0.06em] text-white">
            xnocode
          </span>
        </div>
      </div>

      {/* Frosted Liquid Glass Lock Card */}
      <main className="relative z-10 flex w-full max-w-[23.5rem] flex-col items-center rounded-[2rem] border border-white/[0.11] bg-white/[0.04] px-7 py-10 text-center shadow-[0_32px_80px_-20px_rgba(0,0,0,0.9),inset_0_1px_0_0_rgba(255,255,255,0.16)] backdrop-blur-2xl sm:px-9 sm:py-11">
        {/* Minimal lock medallion */}
        <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-full border border-white/[0.14] bg-white/[0.06] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.18)]">
          <Lock className="h-[18px] w-[18px] text-white/85" strokeWidth={1.75} />
        </div>

        {/* Title */}
        <h1 className="text-[1.45rem] font-semibold tracking-[-0.035em] text-white">
          xnocode
        </h1>

        {/* Calm update notice */}
        <p className="mt-2.5 max-w-[18.5rem] text-[0.84rem] leading-[1.6] text-zinc-400">
          Updates are underway. The site will reopen to everyone once recent
          changes are complete.
        </p>

        {/* macOS-style pill password field with inline submit arrow */}
        <form onSubmit={handleSubmit} className="mt-7 w-full">
          <div className="group relative flex items-center rounded-full border border-white/[0.13] bg-white/[0.06] p-1.5 transition-all duration-200 focus-within:border-white/[0.32] focus-within:bg-white/[0.09] focus-within:shadow-[0_0_0_4px_rgba(255,255,255,0.05)]">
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
              className="h-9 min-w-0 flex-1 bg-transparent pl-4 pr-2 text-[0.88rem] tracking-[0.02em] text-white outline-none placeholder:text-zinc-500"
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
        <p className="mt-4 text-[0.72rem] tracking-[0.04em] text-zinc-500">
          admin access only
        </p>
      </main>
    </div>
  );
}
