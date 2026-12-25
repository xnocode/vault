"use client";

import { useEffect, useRef, useState } from "react";

interface Line {
  id: number;
  text: string;
  tone?: "dim" | "normal" | "bright" | "err" | "ok";
}

const BOOT_LINES: Omit<Line, "id">[] = [
  { text: "xnocodeOS 6.12.0-vault x86_64 (ttys001)", tone: "bright" },
  { text: "updates underway. site will reopen publicly soon.", tone: "dim" },
  { text: "type 'unlock' to authenticate, or 'help' for commands.", tone: "dim" },
  { text: "", tone: "dim" },
];

/**
 * Full-screen interactive Linux TTY lock screen.
 * Supports real shell commands (help, status, whoami, uname, date, ls, clear)
 * and silent-echo password entry via `unlock` / `sudo unlock` / `login`.
 */
export function LockScreen() {
  const [lines, setLines] = useState<Line[]>([]);
  const [booted, setBooted] = useState(false);
  const [mode, setMode] = useState<"cmd" | "pwd">("cmd");
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState<string[]>([]);
  const [histIdx, setHistIdx] = useState<number>(-1);
  const nextId = useRef(1);
  const inputRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const push = (...entries: Omit<Line, "id">[]) => {
    setLines((prev) => [
      ...prev,
      ...entries.map((e) => ({ ...e, id: nextId.current++ })),
    ]);
  };

  // Brief realistic boot sequence
  useEffect(() => {
    let i = 0;
    const timer = setInterval(() => {
      if (i < BOOT_LINES.length) {
        const item = BOOT_LINES[i++];
        push(item);
      } else {
        clearInterval(timer);
        setBooted(true);
        setTimeout(() => inputRef.current?.focus(), 0);
      }
    }, 90);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "auto" });
  }, [lines, booted, loading]);

  const handlePasswordSubmit = async (pwd: string) => {
    push({ text: "[sudo] password for xnocode: ", tone: "normal" });
    setInput("");
    if (!pwd) {
      push({ text: "Sorry, try again.", tone: "err" });
      setMode("cmd");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/unlock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: pwd }),
      });
      const data = (await res.json().catch(() => null)) as
        | { ok?: boolean; error?: string }
        | null;
      if (!res.ok) {
        push({
          text:
            res.status === 401
              ? "Sorry, try again."
              : data?.error || "authentication failed.",
          tone: "err",
        });
        setLoading(false);
        setMode("cmd");
        setTimeout(() => inputRef.current?.focus(), 0);
        return;
      }
      push({ text: "authentication succeeded. mounting /vault...", tone: "ok" });
      window.location.href = "/";
    } catch {
      push({ text: "network error: connection reset by peer", tone: "err" });
      setLoading(false);
      setMode("cmd");
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  };

  const runCommand = (raw: string) => {
    const cmd = raw.trim();
    push({ text: `guest@xnocode:~$ ${raw}`, tone: "bright" });
    setInput("");
    if (!cmd) return;

    setHistory((h) => [raw, ...h].slice(0, 30));
    setHistIdx(-1);

    const lower = cmd.toLowerCase();
    if (
      lower === "unlock" ||
      lower === "sudo unlock" ||
      lower === "sudo unlock vault" ||
      lower === "sudo" ||
      lower === "su" ||
      lower === "login"
    ) {
      setMode("pwd");
      return;
    }
    if (lower === "clear" || lower === "cls") {
      setLines([]);
      return;
    }
    if (lower === "help") {
      push(
        { text: "available commands:", tone: "dim" },
        { text: "  unlock     authenticate with admin password", tone: "normal" },
        { text: "  status     show vault lock status", tone: "normal" },
        { text: "  whoami     print current session user", tone: "normal" },
        { text: "  date       print current date and time", tone: "normal" },
        { text: "  uname -a   print system information", tone: "normal" },
        { text: "  ls         list vault contents", tone: "normal" },
        { text: "  clear      clear terminal screen", tone: "normal" }
      );
      return;
    }
    if (lower === "status") {
      push(
        { text: "vault: locked (updates underway)", tone: "normal" },
        { text: "access: admin only until update completes", tone: "dim" }
      );
      return;
    }
    if (lower === "whoami") {
      push({ text: "guest", tone: "normal" });
      return;
    }
    if (lower === "date") {
      push({ text: new Date().toString(), tone: "normal" });
      return;
    }
    if (lower === "uname" || lower === "uname -a") {
      push({
        text: "Linux xnocode 6.12.0-vault #1 SMP x86_64 GNU/Linux",
        tone: "normal",
      });
      return;
    }
    if (lower === "ls" || lower === "ls -la" || lower === "ls -l") {
      push({ text: "ls: cannot open directory '.': Permission denied", tone: "err" });
      return;
    }
    if (lower === "exit" || lower === "logout") {
      push({ text: "session locked. run 'unlock' to continue.", tone: "dim" });
      return;
    }
    push({ text: `bash: ${cmd.split(/\s+/)[0]}: command not found`, tone: "err" });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.ctrlKey && (e.key === "l" || e.key === "L")) {
      e.preventDefault();
      setLines([]);
      return;
    }
    if (e.ctrlKey && (e.key === "c" || e.key === "C")) {
      e.preventDefault();
      if (mode === "pwd") {
        push({ text: "[sudo] password for xnocode: ^C", tone: "dim" });
        setMode("cmd");
      } else {
        push({ text: `guest@xnocode:~$ ${input}^C`, tone: "dim" });
      }
      setInput("");
      return;
    }
    if (mode === "cmd" && e.key === "ArrowUp") {
      e.preventDefault();
      if (history.length === 0) return;
      const next = Math.min(histIdx + 1, history.length - 1);
      setHistIdx(next);
      setInput(history[next]);
      return;
    }
    if (mode === "cmd" && e.key === "ArrowDown") {
      e.preventDefault();
      if (histIdx <= 0) {
        setHistIdx(-1);
        setInput("");
        return;
      }
      const next = histIdx - 1;
      setHistIdx(next);
      setInput(history[next]);
      return;
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    if (mode === "pwd") {
      void handlePasswordSubmit(input);
    } else {
      runCommand(input);
    }
  };

  const toneClass = (tone?: Line["tone"]) => {
    switch (tone) {
      case "bright":
        return "text-[#f4f4f5]";
      case "dim":
        return "text-[#71717a]";
      case "err":
        return "text-[#f87171]";
      case "ok":
        return "text-[#4ade80]";
      default:
        return "text-[#d4d4d8]";
    }
  };

  return (
    <div
      onClick={() => inputRef.current?.focus()}
      className="min-h-screen min-h-[100dvh] w-full cursor-text bg-black p-4 font-mono text-[13px] leading-[1.6] text-[#d4d4d8] antialiased sm:p-6 sm:text-[14px]"
    >
      <div className="whitespace-pre-wrap break-words">
        {lines.map((line) => (
          <div key={line.id} className={toneClass(line.tone)}>
            {line.text || "\u00A0"}
          </div>
        ))}
      </div>

      {booted && !loading && (
        <form onSubmit={handleSubmit} className="relative flex items-center">
          <span className="shrink-0 whitespace-pre select-none">
            {mode === "pwd" ? (
              <span className="text-[#d4d4d8]">[sudo] password for xnocode: </span>
            ) : (
              <>
                <span className="text-[#a1a1aa]">guest@xnocode</span>
                <span className="text-[#52525b]">:</span>
                <span className="text-[#71717a]">~</span>
                <span className="text-[#52525b]">$ </span>
              </>
            )}
          </span>

          {/* Visual text + solid blinking block cursor */}
          <span className="whitespace-pre text-[#f4f4f5]">
            {mode === "pwd" ? "" : input}
          </span>
          <span
            aria-hidden="true"
            className="inline-block h-[1.1em] w-[0.55em] bg-[#e4e4e7] align-middle"
            style={{ animation: "bn-blink 1.1s steps(1) infinite" }}
          />

          {/* Invisible real input capturing keyboard/mobile typing */}
          <input
            ref={inputRef}
            type={mode === "pwd" ? "password" : "text"}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            autoFocus
            autoCapitalize="off"
            autoCorrect="off"
            autoComplete={mode === "pwd" ? "current-password" : "off"}
            spellCheck={false}
            aria-label={mode === "pwd" ? "Admin password" : "Terminal command"}
            className="absolute inset-0 h-full w-full cursor-text opacity-0"
          />
        </form>
      )}

      {loading && (
        <div className="text-[#71717a]">verifying credentials…</div>
      )}

      <div ref={bottomRef} />
    </div>
  );
}
