"use client";

import { useEffect, useState } from "react";
import { ArrowRight, Lock, Loader2 } from "lucide-react";
import { SITE_UNLOCK_AT_MS } from "@/lib/site-lock";

interface TimeLeft {
  hours: number;
  minutes: number;
  seconds: number;
}

function getTimeLeft(): TimeLeft | null {
  const diff = SITE_UNLOCK_AT_MS - Date.now();
  if (diff <= 0) return null;
  const totalSec = Math.floor(diff / 1000);
  return {
    hours: Math.floor(totalSec / 3600),
    minutes: Math.floor((totalSec % 3600) / 60),
    seconds: totalSec % 60,
  };
}

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

const APPLE_FONT =
  '-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Inter", system-ui, "Helvetica Neue", sans-serif';

const PREVIEW_ROWS = [
  { date: "Dec 25", title: "On Thinking Slowly" },
  { date: "Dec 19", title: "Drawing With Pure Math" },
  { date: "Dec 11", title: "Links Are Thoughts" },
  { date: "Nov 28", title: "The Art of Note-Taking" },
  { date: "Nov 14", title: "Compounding Knowledge" },
  { date: "Oct 30", title: "The Map Is Not the Territory" },
  { date: "Oct 12", title: "On Forgetting" },
  { date: "Sep 24", title: "On Wandering" },
];

/**
 * Lightly-frosted background showing the real look and words of the site
 * behind the glass (public-safe generic lines + decorative dotted sphere).
 */
function FrostedSiteBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 overflow-hidden select-none bg-[#030304]"
    >
      <div className="mx-auto flex h-full max-w-[56rem] flex-col px-6 py-12 font-mono opacity-70 blur-[2.5px] sm:px-8">
        {/* Header */}
        <div className="mb-9">
          <div className="flex items-baseline justify-between">
            <span className="text-[1.9rem] font-bold tracking-[-0.03em] text-zinc-100">
              xnocode<span className="ml-1 font-normal text-zinc-500">~</span>
            </span>
            <span className="text-sm text-zinc-500">~</span>
          </div>
          <div className="mt-2 flex gap-5 text-sm text-zinc-500">
            <span className="text-zinc-200 underline underline-offset-4">
              notes
            </span>
            <span>photos</span>
            <span>github</span>
          </div>
        </div>

        {/* Two-column real-word preview */}
        <div className="flex flex-1 flex-col gap-10 lg:flex-row">
          <div className="flex-[2]">
            <p className="mb-7 max-w-[46ch] text-[0.95rem] leading-[1.65] text-zinc-400">
              Death takes the traveler, never the road. So I keep my journeys,
              my quiet notes, and my unfinished answers on this black page.
            </p>

            <div className="mb-7">
              <div className="mb-2 flex items-baseline justify-between">
                <span className="text-sm font-bold text-zinc-200">
                  <span className="font-normal text-zinc-600"># </span>now
                </span>
                <span className="text-xs text-zinc-600">~/now</span>
              </div>
              <ul className="space-y-1.5 border-l-2 border-zinc-800 pl-3 text-sm text-zinc-400">
                <li>
                  <span className="text-zinc-500">vault → </span>notes &amp; essays
                </li>
                <li>
                  <span className="text-zinc-500">graph → </span>connected ideas
                </li>
                <li>
                  <span className="text-zinc-500">status → </span>updating
                </li>
              </ul>
            </div>

            <div className="mb-5 flex gap-5 border-b border-zinc-800 pb-2 text-sm">
              <span className="-mb-[9px] border-b-2 border-zinc-200 pb-2 text-zinc-200">
                all
              </span>
              <span className="text-zinc-500">posts</span>
              <span className="text-zinc-500">notes</span>
            </div>

            <div className="space-y-2">
              <div className="mb-2 text-sm font-bold text-zinc-200">
                <span className="font-normal text-zinc-600"># </span>2026
              </div>
              {PREVIEW_ROWS.map((row) => (
                <div
                  key={row.title}
                  className="grid grid-cols-[4.5rem_1fr] items-baseline text-[0.9rem] leading-[1.6]"
                >
                  <span className="text-xs text-zinc-500 tabular-nums">
                    {row.date}
                  </span>
                  <span className="truncate text-zinc-300">{row.title}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="hidden flex-1 lg:block">
            <img
              src="/portrait.jpg"
              alt=""
              draggable={false}
              className="h-auto w-full rounded opacity-90"
            />
          </div>
        </div>
      </div>

      {/* Soft dark glass vignette */}
      <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-black/35 to-black/60" />
    </div>
  );
}

/**
 * Apple-inspired Liquid Glass lock screen floating over the frosted site preview.
 */
export function LockScreen() {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [timeLeft, setTimeLeft] = useState<TimeLeft | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const update = () => {
      const next = getTimeLeft();
      if (!next) {
        setTimeLeft(null);
        window.location.href = "/";
        return;
      }
      setTimeLeft(next);
    };
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, []);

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
      className="relative flex min-h-screen min-h-[100dvh] w-full items-center justify-center overflow-hidden bg-[#030304] px-5 text-white antialiased"
    >
      <FrostedSiteBackground />

      {/* Centered Apple Glass Card — ultra-translucent with deep blur(40px) saturate(180%) */}
      <main
        style={{
          background: "rgba(255, 255, 255, 0.04)",
          backdropFilter: "blur(40px) saturate(180%)",
          WebkitBackdropFilter: "blur(40px) saturate(180%)",
          boxShadow:
            "0 24px 64px rgba(0, 0, 0, 0.55), inset 0 0.5px 0 rgba(255, 255, 255, 0.35), inset 0 -0.5px 0 rgba(255, 255, 255, 0.08)",
        }}
        className="relative z-10 flex w-full max-w-[23.5rem] flex-col items-center rounded-[2rem] border border-white/[0.18] px-7 py-10 text-center sm:px-9 sm:py-11"
      >
        <div
          style={{
            background: "rgba(255, 255, 255, 0.08)",
            backdropFilter: "blur(24px) saturate(180%)",
            WebkitBackdropFilter: "blur(24px) saturate(180%)",
          }}
          className="mb-5 flex h-12 w-12 items-center justify-center rounded-full border border-white/[0.22] shadow-[inset_0_0.5px_0_rgba(255,255,255,0.4)]"
        >
          <Lock className="h-[18px] w-[18px] text-white/95" strokeWidth={1.75} />
        </div>

        <h1 className="text-[1.75rem] font-semibold tracking-[-0.03em] text-white">
          xnocode
        </h1>

        <p className="mt-2.5 max-w-[19.5rem] text-[0.86rem] font-normal leading-[1.62] text-white/75">
          Closed for now while updates are being finished. You can enter early
          if you have the password, or return when the clock hits zero.
        </p>

        {/* Live Apple glass countdown clock (hours · min · sec) */}
        <div
          aria-live="polite"
          aria-label="Countdown to automatic unlock"
          style={{
            background: "rgba(255, 255, 255, 0.05)",
            backdropFilter: "blur(20px) saturate(160%)",
            WebkitBackdropFilter: "blur(20px) saturate(160%)",
          }}
          className="mt-6 grid w-full grid-cols-3 gap-2 rounded-2xl border border-white/[0.14] px-4 py-3.5 shadow-[inset_0_0.5px_0_rgba(255,255,255,0.22)]"
        >
          {[
            { label: "hrs", value: mounted && timeLeft ? pad(timeLeft.hours) : "--" },
            { label: "min", value: mounted && timeLeft ? pad(timeLeft.minutes) : "--" },
            { label: "sec", value: mounted && timeLeft ? pad(timeLeft.seconds) : "--" },
          ].map((item) => (
            <div key={item.label} className="flex flex-col items-center">
              <span className="text-[1.35rem] font-semibold leading-none tracking-[-0.02em] text-white tabular-nums">
                {item.value}
              </span>
              <span className="mt-1.5 text-[0.62rem] font-medium uppercase tracking-[0.14em] text-white/50">
                {item.label}
              </span>
            </div>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="mt-6 w-full">
          <div
            style={{
              background: "rgba(255, 255, 255, 0.06)",
              backdropFilter: "blur(20px) saturate(160%)",
              WebkitBackdropFilter: "blur(20px) saturate(160%)",
            }}
            className="flex items-center rounded-full border border-white/[0.18] p-1.5 shadow-[inset_0_0.5px_0_rgba(255,255,255,0.24)] transition-all duration-200 focus-within:border-white/[0.45] focus-within:shadow-[inset_0_0.5px_0_rgba(255,255,255,0.32),0_0_0_4px_rgba(255,255,255,0.08)]"
          >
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
              className="h-9 min-w-0 flex-1 bg-transparent pl-4 pr-2 text-[0.9rem] tracking-[0.015em] text-white outline-none placeholder:text-white/45"
            />
            <button
              type="submit"
              disabled={loading || !password}
              aria-label="Unlock"
              className="flex h-9 w-9 flex-shrink-0 cursor-pointer items-center justify-center rounded-full bg-white text-black transition-all duration-200 hover:bg-white/90 active:scale-95 disabled:cursor-not-allowed disabled:bg-white/20 disabled:text-white/45"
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
                className="text-[0.78rem] font-medium text-red-300/95"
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
