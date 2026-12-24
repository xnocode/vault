"use client";

import { useEffect, useRef, useState } from "react";

type Mood = "idle" | "happy" | "sparkle" | "love" | "wink" | "shy";

const MOODS: { mood: Mood; line: string }[] = [
  { mood: "happy", line: "hi! ^◡^" },
  { mood: "sparkle", line: "happy reading ✨" },
  { mood: "love", line: "u found me ♥" },
  { mood: "wink", line: "*boop!*" },
  { mood: "shy", line: "stay curious~" },
];

/**
 * Clean minimal animated Vault companion bot.
 * Floats & blinks idly; cycles through cute expressions + speech bubble on hover/tap.
 */
export function CuteBot() {
  const [moodIndex, setMoodIndex] = useState<number | null>(null);
  const [blinking, setBlinking] = useState(false);
  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Natural idle blink every ~3.8s
  useEffect(() => {
    const interval = setInterval(() => {
      setBlinking(true);
      setTimeout(() => setBlinking(false), 160);
    }, 3800);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    return () => {
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
    };
  }, []);

  const triggerReaction = () => {
    setMoodIndex((prev) => (prev === null ? 0 : (prev + 1) % MOODS.length));
    if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
    resetTimerRef.current = setTimeout(() => {
      setMoodIndex(null);
    }, 2400);
  };

  const active = moodIndex !== null ? MOODS[moodIndex] : null;
  const mood: Mood = active?.mood ?? "idle";

  return (
    <div className="mt-6 flex flex-col items-center select-none">
      {/* Speech bubble */}
      <div
        className={`mb-1.5 rounded-full border border-garden/30 bg-surface px-2.5 py-0.5 font-mono text-[11px] text-foreground transition-all duration-200 ${
          active
            ? "translate-y-0 opacity-100"
            : "pointer-events-none translate-y-1 opacity-0"
        }`}
      >
        {active?.line ?? "hi!"}
      </div>

      {/* Interactive animated SVG bot */}
      <button
        type="button"
        onClick={triggerReaction}
        onMouseEnter={() => {
          if (moodIndex === null) triggerReaction();
        }}
        aria-label="Cute vault bot"
        className="bot-float group relative cursor-pointer rounded-xl p-1.5 transition-transform active:scale-95 focus:outline-none"
      >
        <svg
          width="68"
          height="64"
          viewBox="0 0 68 64"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="drop-shadow-[0_0_10px_rgba(168,130,255,0.22)] transition-transform duration-200 group-hover:scale-105"
        >
          {/* Antenna */}
          <line
            x1="34"
            y1="14"
            x2="34"
            y2="6"
            stroke="#a882ff"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <circle
            cx="34"
            cy="5"
            r="3"
            fill={active ? "#f0abfc" : "#a882ff"}
            className="transition-colors duration-200"
          />

          {/* Side ears */}
          <rect x="7" y="27" width="5" height="12" rx="2.5" fill="#7c5ce6" />
          <rect x="56" y="27" width="5" height="12" rx="2.5" fill="#7c5ce6" />

          {/* Head shell */}
          <rect
            x="11"
            y="14"
            width="46"
            height="38"
            rx="14"
            fill="#111116"
            stroke="#a882ff"
            strokeWidth="1.8"
          />

          {/* Face visor */}
          <rect
            x="16"
            y="20"
            width="36"
            height="24"
            rx="9"
            fill="#060609"
            stroke="#2a2344"
            strokeWidth="1"
          />

          {/* Cute blush cheeks when reacting */}
          {active && (
            <>
              <ellipse cx="21" cy="36" rx="3.2" ry="1.8" fill="#f472b6" opacity="0.55" />
              <ellipse cx="47" cy="36" rx="3.2" ry="1.8" fill="#f472b6" opacity="0.55" />
            </>
          )}

          {/* Eyes by mood */}
          {mood === "idle" && (
            blinking ? (
              <>
                <line x1="22" y1="30" x2="28" y2="30" stroke="#c4adff" strokeWidth="2" strokeLinecap="round" />
                <line x1="40" y1="30" x2="46" y2="30" stroke="#c4adff" strokeWidth="2" strokeLinecap="round" />
              </>
            ) : (
              <>
                <circle cx="25" cy="30" r="2.8" fill="#c4adff" />
                <circle cx="43" cy="30" r="2.8" fill="#c4adff" />
                <circle cx="26" cy="29" r="0.9" fill="#ffffff" />
                <circle cx="44" cy="29" r="0.9" fill="#ffffff" />
              </>
            )
          )}

          {mood === "happy" && (
            <>
              <path d="M22 31 Q25 26 28 31" stroke="#c4adff" strokeWidth="2.2" strokeLinecap="round" fill="none" />
              <path d="M40 31 Q43 26 46 31" stroke="#c4adff" strokeWidth="2.2" strokeLinecap="round" fill="none" />
            </>
          )}

          {mood === "sparkle" && (
            <>
              <path d="M25 26 L26.3 29.2 L29.5 30.5 L26.3 31.8 L25 35 L23.7 31.8 L20.5 30.5 L23.7 29.2 Z" fill="#f0abfc" />
              <path d="M43 26 L44.3 29.2 L47.5 30.5 L44.3 31.8 L43 35 L41.7 31.8 L38.5 30.5 L41.7 29.2 Z" fill="#f0abfc" />
            </>
          )}

          {mood === "love" && (
            <>
              <path d="M25 33.5 C21.5 30.5 21 27.5 23 26.8 C24.2 26.4 25 27.5 25 27.5 C25 27.5 25.8 26.4 27 26.8 C29 27.5 28.5 30.5 25 33.5 Z" fill="#f472b6" />
              <path d="M43 33.5 C39.5 30.5 39 27.5 41 26.8 C42.2 26.4 43 27.5 43 27.5 C43 27.5 43.8 26.4 45 26.8 C47 27.5 46.5 30.5 43 33.5 Z" fill="#f472b6" />
            </>
          )}

          {mood === "wink" && (
            <>
              <path d="M22 28 L27 30.5 L22 33" stroke="#c4adff" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" fill="none" />
              <circle cx="43" cy="30" r="2.8" fill="#c4adff" />
              <circle cx="44" cy="29" r="0.9" fill="#ffffff" />
            </>
          )}

          {mood === "shy" && (
            <>
              <circle cx="25" cy="30.5" r="2.4" fill="#c4adff" />
              <circle cx="43" cy="30.5" r="2.4" fill="#c4adff" />
            </>
          )}

          {/* Cute mouth */}
          {mood === "idle" ? (
            <path d="M31 37 Q34 39 37 37" stroke="#9d85e8" strokeWidth="1.6" strokeLinecap="round" fill="none" />
          ) : mood === "shy" ? (
            <path d="M30 37 Q32 39 34 37 Q36 39 38 37" stroke="#f0abfc" strokeWidth="1.7" strokeLinecap="round" fill="none" />
          ) : (
            <path d="M30 36 Q34 40.5 38 36" stroke="#f0abfc" strokeWidth="1.9" strokeLinecap="round" fill="none" />
          )}

          {/* Little feet */}
          <rect x="24" y="52" width="7" height="4" rx="2" fill="#7c5ce6" />
          <rect x="37" y="52" width="7" height="4" rx="2" fill="#7c5ce6" />
        </svg>
      </button>
    </div>
  );
}
