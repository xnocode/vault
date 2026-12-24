import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const JUDGE0_URL = "https://ce.judge0.com";
const WANDBOX_URL = "https://wandbox.org/api/compile.json";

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

/** Fallback Wandbox compiler names when Judge0 CE is unavailable. */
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

async function runWithWandbox(
  code: string,
  lang: string,
  input?: string
) {
  const compiler = WANDBOX_COMPILER_MAP[lang];
  if (!compiler) return null;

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
}

export async function POST(req: NextRequest) {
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

    // Try Judge0 CE first; fall back to Wandbox if Judge0 is down or errors.
    let judge0Status: number | null = null;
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
          signal: AbortSignal.timeout(7000),
        }
      );

      if (submissionRes.ok) {
        const result = (await submissionRes.json()) as Judge0Response;
        const decode = (s: string | null): string | null => {
          if (!s) return null;
          try {
            return Buffer.from(s, "base64").toString("utf8");
          } catch {
            return s;
          }
        };
        return NextResponse.json({
          stdout: decode(result.stdout),
          stderr: decode(result.stderr),
          compileOutput: decode(result.compile_output),
          message: decode(result.message),
          time: result.time,
          memory: result.memory,
          status: result.status,
        });
      }
      judge0Status = submissionRes.status;
    } catch {
      // Fall through to Wandbox
    }

    const fallback = await runWithWandbox(code, langKey, input);
    if (fallback) {
      return NextResponse.json(fallback);
    }

    return NextResponse.json(
      {
        error: judge0Status
          ? `Code runner service temporarily unavailable (Judge0 HTTP ${judge0Status})`
          : "Code runner service temporarily unavailable",
      },
      { status: 502 }
    );
  } catch (e) {
    return NextResponse.json(
      { error: `Request failed: ${(e as Error).message}` },
      { status: 500 }
    );
  }
}
