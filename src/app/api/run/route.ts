import { NextRequest, NextResponse } from "next/server";
import { getClientIp, rateLimit, tooManyRequests } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const JUDGE0_URL = "https://ce.judge0.com";
const WANDBOX_URL = "https://wandbox.org/api/compile.json";
const CODAPI_URL = "https://api.codapi.org/v1/exec";

/** Map of language names (as used in code fences) → Judge0 CE language IDs. */
const LANGUAGE_MAP: Record<string, number> = {
  python: 71,
  python3: 71,
  py: 71,
  javascript: 63,
  js: 63,
  node: 63,
  typescript: 74,
  ts: 74,
  tsx: 74,
  jsx: 63,
  c: 103,
  "c99": 103,
  cpp: 105,
  "c++": 105,
  cpp17: 105,
  "cpp14": 105,
  java: 91,
  go: 60,
  golang: 60,
  rust: 73,
  rs: 73,
  ruby: 72,
  rb: 72,
  php: 68,
  swift: 83,
  kotlin: 78,
  kt: 78,
  scala: 81,
  lua: 64,
  bash: 46,
  sh: 46,
  shell: 46,
  sql: 82,
  dart: 48,
  elixir: 57,
  clojure: 86,
  haskell: 61,
  hs: 61,
  perl: 85,
  r: 80,
  "racket": 84,
  "f#": 93,
  "c#": 51,
  csharp: 51,
  cs: 51,
  "objective-c": 84,
  "assembly": 45,
  nasm: 45,
  "fortran": 66,
  zig: 110,
  "nim": 96,
  "crystal": 97,
  "vb.net": 101,
};

/** Fast primary sandboxes on Codapi (~0.6–1.4s, used when stdin is not needed). */
const CODAPI_SANDBOX_MAP: Record<string, string> = {
  python: "python",
  python3: "python",
  py: "python",
  typescript: "typescript",
  ts: "typescript",
  tsx: "typescript",
  c: "c",
  c99: "c",
  cpp: "cpp",
  "c++": "cpp",
  cpp17: "cpp",
  cpp14: "cpp",
  java: "java",
  go: "go",
  golang: "go",
  rust: "rust",
  rs: "rust",
  ruby: "ruby",
  rb: "ruby",
  php: "php",
};

/** Fallback Wandbox compiler names (also handles stdin, JS, Bash, etc.). */
const WANDBOX_COMPILER_MAP: Record<string, string> = {
  python: "cpython-3.13.18",
  python3: "cpython-3.13.18",
  py: "cpython-3.13.18",
  javascript: "nodejs-20.17.0",
  js: "nodejs-20.17.0",
  node: "nodejs-20.17.0",
  jsx: "nodejs-20.17.0",
  typescript: "typescript-5.6.2",
  ts: "typescript-5.6.2",
  tsx: "typescript-5.6.2",
  c: "gcc-head-c",
  c99: "gcc-head-c",
  cpp: "gcc-head",
  "c++": "gcc-head",
  cpp17: "gcc-head",
  cpp14: "gcc-head",
  java: "openjdk-jdk-22+36",
  go: "go-1.27.4",
  golang: "go-1.27.4",
  rust: "rust-1.100.0",
  rs: "rust-1.100.0",
  ruby: "ruby-4.0.2",
  rb: "ruby-4.0.2",
  php: "php-8.3.12",
  swift: "swift-6.0.1",
  scala: "scala-3.5.1",
  lua: "lua-5.4.7",
  bash: "bash",
  sh: "bash",
  shell: "bash",
  sql: "sqlite-3.46.1",
  elixir: "elixir-1.17.3",
  haskell: "ghc-9.10.1",
  hs: "ghc-9.10.1",
  perl: "perl-5.44.0",
  r: "r-4.4.1",
  "c#": "mono-6.12.0.199",
  csharp: "mono-6.12.0.199",
  cs: "mono-6.12.0.199",
  zig: "zig-head",
  nim: "nim-2.4.2",
  crystal: "crystal-1.13.3",
};

interface RunRequest {
  code: string;
  language: string;
  input?: string;
}

interface Judge0Response {
  stdout: string | null;
  stderr: string | null;
  compile_output: string | null;
  message: string | null;
  time: string | null;
  memory: number | null;
  status: { id: number; description: string } | null;
  token?: string;
}

interface WandboxResponse {
  status?: string;
  compiler_output?: string;
  compiler_error?: string;
  program_output?: string;
  program_error?: string;
}

interface CodapiResponse {
  ok?: boolean;
  duration?: number;
  stdout?: string;
  stderr?: string;
}

async function runWithCodapi(code: string, lang: string) {
  const sandbox = CODAPI_SANDBOX_MAP[lang];
  if (!sandbox) return null;

  try {
    const res = await fetch(CODAPI_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sandbox,
        command: "run",
        files: { "": code },
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return null;

    const data = (await res.json()) as CodapiResponse;
    if (data.stderr?.trim() === "unknown sandbox") return null;

    const ok = Boolean(data.ok);
    return {
      stdout: data.stdout || null,
      stderr: data.stderr || null,
      compileOutput: null,
      message: null,
      time: typeof data.duration === "number" ? (data.duration / 1000).toFixed(2) : null,
      memory: null,
      status: {
        id: ok ? 3 : 11,
        description: ok ? "Accepted" : "Error",
      },
    };
  } catch {
    return null;
  }
}

async function runWithWandbox(
  code: string,
  lang: string,
  input?: string
) {
  const compiler = WANDBOX_COMPILER_MAP[lang];
  if (!compiler) return null;

  try {
    const res = await fetch(WANDBOX_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code,
        compiler,
        stdin: input || "",
      }),
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) return null;

    const data = (await res.json()) as WandboxResponse;
    const compileOutput =
      [data.compiler_error, data.compiler_output].filter(Boolean).join("\n") ||
      null;
    const stderr = data.program_error || null;
    const stdout = data.program_output || null;
    const exitOk = data.status === "0" && !compileOutput;

    return {
      stdout,
      stderr,
      compileOutput,
      message: null,
      time: null,
      memory: null,
      status: {
        id: exitOk ? 3 : compileOutput ? 6 : 11,
        description: exitOk
          ? "Accepted"
          : compileOutput
            ? "Compilation Error"
            : "Runtime Error",
      },
    };
  } catch {
    return null;
  }
}

async function runWithJudge0(
  code: string,
  languageId: number,
  input?: string
) {
  try {
    const encodedCode = Buffer.from(code).toString("base64");
    const encodedInput = Buffer.from(input || "").toString("base64");
    const submissionRes = await fetch(
      `${JUDGE0_URL}/submissions/?base64_encoded=true&wait=true&fields=stdout,stderr,compile_output,message,time,memory,status,token`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source_code: encodedCode,
          language_id: languageId,
          stdin: encodedInput,
        }),
        signal: AbortSignal.timeout(5000),
      }
    );
    if (!submissionRes.ok) return null;

    const result = (await submissionRes.json()) as Judge0Response;
    const decode = (s: string | null): string | null => {
      if (!s) return null;
      try {
        return Buffer.from(s, "base64").toString("utf8");
      } catch {
        return s;
      }
    };
    return {
      stdout: decode(result.stdout),
      stderr: decode(result.stderr),
      compileOutput: decode(result.compile_output),
      message: decode(result.message),
      time: result.time,
      memory: result.memory,
      status: result.status,
    };
  } catch {
    return null;
  }
}

export async function POST(req: NextRequest) {
  const rl = rateLimit(`run:${getClientIp(req)}`, 20, 60 * 1000);
  if (!rl.ok) return tooManyRequests(rl.retryAfter);

  try {
    const body = (await req.json()) as RunRequest;
    const { code, language, input } = body;
    if (!code || !language) {
      return NextResponse.json(
        { error: "code and language are required" },
        { status: 400 }
      );
    }
    const langKey = language.toLowerCase();
    const languageId = LANGUAGE_MAP[langKey];
    if (!languageId) {
      return NextResponse.json(
        {
          error: `Unsupported language: "${language}". Supported: ${Object.keys(LANGUAGE_MAP).join(", ")}`,
        },
        { status: 400 }
      );
    }

    const hasInput = Boolean(input && input.length > 0);

    // 1. Fast path (~0.6-1.4s): Codapi when no stdin is required
    if (!hasInput) {
      const codapi = await runWithCodapi(code, langKey);
      if (codapi) return NextResponse.json(codapi);
    }

    // 2. Wandbox (supports stdin, JS, Bash, and fallback for all languages)
    const wandbox = await runWithWandbox(code, langKey, input);
    if (wandbox) return NextResponse.json(wandbox);

    // 3. Judge0 CE fallback
    const judge0 = await runWithJudge0(code, languageId, input);
    if (judge0) return NextResponse.json(judge0);

    return NextResponse.json(
      { error: "Code runner service temporarily unavailable. Please try again in a moment." },
      { status: 502 }
    );
  } catch (e) {
    return NextResponse.json(
      { error: `Request failed: ${(e as Error).message}` },
      { status: 500 }
    );
  }
}
