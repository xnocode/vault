"use client";

import { useRef, useState } from "react";

interface LogLine {
  kind: "cmd" | "info" | "err" | "ok";
  text: string;
}

/**
 * Modern minimal macOS/Ghostty-style terminal lock screen.
 * Unlock by typing the admin password into the [sudo] prompt and pressing Enter.
 */
export function LockScreen() {
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [attempts, setAttempts] = useState<LogLine[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  const focusPrompt = () => {
    inputRef.current?.focus();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password || loading) return;
    setLoading(true);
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
        setAttempts((prev) => [
          ...prev.slice(-3),
          {
            kind: "err",
            text:
              res.status === 401
                ? "Sorry, try again."
                : data?.error || "Authentication failed.",
          },
        ]);
        setLoading(false);
        setTimeout(() => inputRef.current?.focus(), 0);
        return;
      }
      setAttempts((prev) => [
        ...prev.slice(-3),
        { kind: "ok", text: "access granted. opening vault…" },
      ]);
      window.location.href = "/";
    } catch {
      setAttempts((prev) => [
        ...prev.slice(-3),
        { kind: "err", text: "Network error. Please try again." },
      ]);
      setLoading(false);
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  };

  return (
    <div className="relative flex min-h-screen min-h-[100dvh] w-full items-center justify-center overflow-hidden bg-black px-4 font-mono text-zinc-200 antialiased">
      {/* Subtle monochrome glow behind the terminal window */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 flex items-center justify-center overflow-hidden select-none"
      >
        <div
          className="h-[34rem] w-[42rem] rounded-full opacity-[0.09] blur-[120px]"
          style={{
            background:
              "radial-gradient(circle, rgba(255,255,255,0.55) 0%, rgba(161,161,170,0.16) 50%, transparent 72%)",
          }}
        />
      </div>

      {/* Modern Terminal Window */}
      <main
        onClick={focusPrompt}
        className="relative z-10 w-full max-w-[38rem] cursor-text overflow-hidden rounded-xl border border-white/[0.12] bg-[#0a0a0a]/90 shadow-[0_32px_90px_-16px_rgba(0,0,0,0.95),inset_0_1px_0_0_rgba(255,255,255,0.08)] backdrop-blur-xl"
      >
        {/* Title bar */}
        <div className="flex items-center justify-between border-b border-white/[0.08] bg-white/[0.025] px-4 py-2.5 select-none">
          <div className="flex items-center gap-2" aria-hidden="true">
            <span className="h-2.5 w-2.5 rounded-full bg-white/[0.18]" />
            <span className="h-2.5 w-2.5 rounded-full bg-white/[0.18]" />
            <span className="h-2.5 w-2.5 rounded-full bg-white/[0.18]" />
          </div>
          <span className="text-[0.72rem] tracking-[0.02em] text-zinc-500">
            xnocode — -zsh
          </span>
          <span className="w-10" aria-hidden="true" />
        </div>

        {/* Terminal content */}
        <div className="min-h-[15rem] p-5 sm:p-6 text-[0.83rem] sm:text-[0.87rem] leading-[1.7]">
          <p className="text-zinc-500">xnocode session initialized on ttys001</p>

          <div className="mt-3">
            <p>
              <span className="text-zinc-500">guest@xnocode</span>
              <span className="text-zinc-600">:</span>
              <span className="text-zinc-400">~</span>
              <span className="text-zinc-500">$ </span>
              <span className="text-zinc-100">status</span>
            </p>
            <p className="text-zinc-400">
              <span className="text-zinc-600">state   </span>
              <span className="text-zinc-200">locked</span>
            </p>
            <p className="text-zinc-400">
              <span className="text-zinc-600">notice  </span>
              <span>
                updates underway. site will reopen publicly soon.
              </span>
            </p>
          </div>

          <div className="mt-4">
            <p>
              <span className="text-zinc-500">guest@xnocode</span>
              <span className="text-zinc-600">:</span>
              <span className="text-zinc-400">~</span>
              <span className="text-zinc-500">$ </span>
              <span className="text-zinc-100">sudo unlock vault</span>
            </p>

            {attempts.map((line, idx) => (
              <p
                key={idx}
                className={
                  line.kind === "err"
                    ? "text-red-300/90"
                    : line.kind === "ok"
                    ? "text-emerald-300/90"
                    : "text-zinc-400"
                }
              >
                {line.text}
              </p>
            ))}

            <form onSubmit={handleSubmit} className="mt-0.5 flex flex-wrap items-center">
              <label
                htmlFor="sudo-password"
                className="shrink-0 whitespace-pre text-zinc-300"
              >
                {"[sudo] password for xnocode: "}
              </label>
              <div className="relative flex min-w-[6rem] flex-1 items-center">
                <input
                  ref={inputRef}
                  id="sudo-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={loading}
                  autoFocus
                  autoComplete="current-password"
                  spellCheck={false}
                  aria-label="Admin password"
                  className="w-full bg-transparent text-zinc-100 caret-zinc-200 outline-none"
                />
              </div>
            </form>

            {loading && (
              <p className="mt-1 text-zinc-500">verifying…</p>
            )}
          </div>

          <p className="mt-6 text-[0.72rem] text-zinc-600 select-none">
            press enter to authenticate
          </p>
        </div>
      </main>
    </div>
  );
}
