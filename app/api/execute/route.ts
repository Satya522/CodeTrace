import { NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/backend/lib/rateLimit";

const EXECUTE_LIMIT = 20;
const WINDOW_MS = 60_000;

// Free, no-API-key Wandbox compilers (replaces public Piston API, which went whitelist-only Feb 2026).
const WANDBOX_COMPILER_MAP: Record<string, string> = {
  python: "cpython-3.15.2",
  java: "openjdk-jdk-21+35",
  cpp: "gcc-13.2.0",
  c: "gcc-13.2.0-c",
  javascript: "nodejs-20.17.0",
  typescript: "typescript-5.6.2",
  go: "go-1.25.14",
  rust: "rust-1.98.1",
  sql: "sqlite-3.46.1",
};

function prepareCodeForWandbox(language: string, code: string): string {
  // Wandbox compiles Java into `prog.java`, so `public class Main` fails unless non-public.
  if (language === "java") {
    return code.replace(/\bpublic\s+class\s+(\w+)/, "class $1");
  }
  return code;
}

export async function POST(req: Request) {
  try {
    const rate = checkRateLimit("execute", getClientIp(req), EXECUTE_LIMIT, WINDOW_MS);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: `Rate limit exceeded. Try again in ${rate.retryAfterSeconds}s.` },
        { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
      );
    }

    const body = await req.json().catch(() => null);
    const language = typeof body?.language === "string" ? body.language.trim().toLowerCase() : "";
    const code = typeof body?.code === "string" ? body.code : "";
    const testCode = typeof body?.testCode === "string" ? body.testCode : "";

    if (!language || !code) {
      return NextResponse.json({ error: "Missing language or code" }, { status: 400 });
    }

    const compiler = WANDBOX_COMPILER_MAP[language];
    if (!compiler) {
      return NextResponse.json(
        { error: `Language "${language}" is not supported by the remote execution sandbox.` },
        { status: 400 }
      );
    }

    const fullCode = prepareCodeForWandbox(
      language,
      testCode ? `${code}\n\n${testCode}` : code
    );

    const response = await fetch("https://wandbox.org/api/compile.json", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ compiler, code: fullCode }),
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => "");
      return NextResponse.json(
        { error: `Execution service error (${response.status}): ${errorText || "Unavailable"}` },
        { status: 502 }
      );
    }

    const data = await response.json();
    const exitCode = Number(data.status ?? (data.compiler_error ? 1 : 0));

    return NextResponse.json({
      provider: "wandbox",
      compile: data.compiler_error || data.compiler_output
        ? {
            stdout: data.compiler_output || "",
            stderr: data.compiler_error || "",
            code: data.compiler_error ? 1 : 0,
          }
        : undefined,
      run: {
        stdout: data.program_output || "",
        stderr: data.program_error || "",
        code: Number.isFinite(exitCode) ? exitCode : 0,
      },
    });
  } catch (error: unknown) {
    console.error("Execution API Error:", error);
    const message = error instanceof Error ? error.message : "Internal Server Error";
    return NextResponse.json({ error: "Execution failed", details: message }, { status: 500 });
  }
}
