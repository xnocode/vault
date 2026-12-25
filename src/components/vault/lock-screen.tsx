"use client";

import { useState } from "react";
import { ArrowRight, Lock, Loader2 } from "lucide-react";

const APPLE_FONT =
  '-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Inter", system-ui, "Helvetica Neue", sans-serif';

/**
 * Pure macOS / iOS-inspired lock screen.
 * No fake skeleton bars, no heavy box — just the dotted sphere floating
 * behind silky dark glass, clean Apple typography, and a single pill input.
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
    <div
      style={{ fontFamily: APPLE_FONT }}
      className="relative flex min-h-screen min-h-[100dvh] w-full flex-col items-center justify-center overflow-hidden bg-black px-6 text-white antialiased"
    >
      {/* Atmospheric backdrop: real dotted sphere softly glowing in dark space */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 flex items-center justify-center overflow-hidden select-none"
      >
        <div
          className="absolute h-[38rem] w-[38rem] rounded-full opacity-[0.14] blur-[120px]"
          style={{
            background:
              "radial-gradient(circle, rgba(255,255,255,0.7) 0%, rgba(161,161,170,0.2) 45%, transparent 72%)",
          }}
        />
        <img
          src="/portrait.jpg"
          alt=""
          draggable={false}
          className="h-[min(82vw,34rem)] w-[min(82vw,34rem)] rounded-full object-cover opacity-[0.32] blur-[1.5px] [mask-image:radial-gradient(circle,black_48%,transparent_78%)]"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-black/35 to-black/75" />
      </div>

      {/* Borderless macOS Lock Screen Center Stack */}
      <main className="relative z-10 flex w-full max-w-[21.5rem] flex-col items-center text-center">
        {/* Subtle frosted lock badge */}
        <div className="mb-5 flex h-11 w-11 items-center justify-center rounded-full border border-white/[0.14] bg-white/[0.06] backdrop-blur-md shadow-[inset_0_1px_0_0_rgba(255,255,255,0.2)]">
          <Lock className="h-[17px] w-[17px] text-white/90" strokeWidth={1.75} />
        </div>

        {/* Title — true Apple tight sans-serif */}
        <h1 className="text-[2rem] font-semibold leading-tight tracking-[-0.03em] text-white">
          xnocode
        </h1>

        {/* Calm concise message */}
        <p className="mt-2.5 text-[0.92rem] font-normal leading-[1.55] tracking-[-0.005em] text-white/60">
          Updates are underway. The site will reopen to everyone soon.
        </p>

        {/* macOS-style frosted pill password input */}
        <form onSubmit={handleSubmit} className="mt-8 w-full">
          <div className="flex items-center rounded-full border border-white/[0.18] bg-white/[0.09] p-1.5 backdrop-blur-2xl shadow-[0_12px_40px_rgba(0,0,0,0.55),inset_0_1px_0_0_rgba(255,255,255,0.18)] transition-all duration-200 focus-within:border-white/[0.4] focus-within:bg-white/[0.13] focus-within:shadow-[0_12px_40px_rgba(0,0,0,0.55),0_0_0_4px_rgba(255,255,255,0.08)]">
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
              className="h-9 min-w-0 flex-1 bg-transparent pl-4 pr-2 text-[0.92rem] tracking-[0.01em] text-white outline-none placeholder:text-white/45"
            />
            <button
              type="submit"
              disabled={loading || !password}
              aria-label="Unlock"
              className="flex h-9 w-9 flex-shrink-0 cursor-pointer items-center justify-center rounded-full bg-white text-black transition-all duration-200 hover:bg-white/90 active:scale-95 disabled:cursor-not-allowed disabled:bg-white/15 disabled:text-white/40"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2.2} />
              ) : (
                <ArrowRight className="h-4 w-4" strokeWidth={2.3} />
              )}
            </button>
          </div>

          <div className="mt-3 min-h-[1.25rem]">
            {error && (
              <p
                role="alert"
                className="text-[0.8rem] font-medium text-red-300/95"
              >
                {error}
              </p>
            )}
          </div>
        </form>
      </main>
    </div>
  );
}
