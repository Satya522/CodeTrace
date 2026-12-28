import { execFile } from "child_process";
import crypto from "crypto";
import fs from "fs";
import path from "path";

const TEMP_ROOT = path.join(process.cwd(), ".temp_trace");

/**
 * Local host-level execution (python / g++ / gdb / javac / java) is ONLY allowed in
 * development/test environments, or in production when explicitly opted in via
 * ENABLE_UNSAFE_LOCAL_EXEC=true (e.g. inside an isolated container).
 */
export function isLocalExecAllowed(): boolean {
  if (process.env.ENABLE_UNSAFE_LOCAL_EXEC === "true") return true;
  return process.env.NODE_ENV !== "production";
}

/**
 * Minimal allowlisted environment for untrusted child processes so server secrets
 * (GROQ_API_KEY, GEMINI_API_KEY, NEXTAUTH_SECRET, DATABASE_URL, etc.) are never exposed.
 */
export function getSafeChildEnv(): NodeJS.ProcessEnv {
  const allowList = [
    "PATH",
    "Path",
    "PATHEXT",
    "SYSTEMROOT",
    "SystemRoot",
    "WINDIR",
    "TEMP",
    "TMP",
    "HOME",
    "USERPROFILE",
    "LANG",
    "LC_ALL",
    "JAVA_HOME",
  ];
  const safeEnv: NodeJS.ProcessEnv = { NODE_ENV: process.env.NODE_ENV };
  for (const key of allowList) {
    if (process.env[key] !== undefined) {
      safeEnv[key] = process.env[key];
    }
  }
  return safeEnv;
}

export function createSessionDir(): string {
  const sessionId = crypto.randomBytes(12).toString("hex");
  const sessionDir = path.join(TEMP_ROOT, sessionId);
  fs.mkdirSync(sessionDir, { recursive: true });
  return sessionDir;
}

export function cleanupSessionDir(sessionDir: string): void {
  try {
    if (sessionDir && fs.existsSync(sessionDir)) {
      fs.rmSync(sessionDir, { recursive: true, force: true });
    }
  } catch {
    // Best-effort cleanup
  }
}

export interface RunResult {
  stdout: string;
  stderr: string;
}

export function runFileAsync(
  command: string,
  args: string[],
  options: { cwd: string; timeout: number; maxBuffer?: number; env?: NodeJS.ProcessEnv }
): Promise<RunResult> {
  return new Promise((resolve, reject) => {
    execFile(
      command,
      args,
      {
        cwd: options.cwd,
        timeout: options.timeout,
        maxBuffer: options.maxBuffer ?? 5 * 1024 * 1024,
        env: options.env ?? getSafeChildEnv(),
        windowsHide: true,
        encoding: "utf8",
      },
      (error, stdout, stderr) => {
        if (error) {
          const enriched = error as NodeJS.ErrnoException & { stdout?: string; stderr?: string };
          enriched.stdout = stdout ?? "";
          enriched.stderr = stderr ?? "";
          reject(enriched);
          return;
        }
        resolve({ stdout: stdout ?? "", stderr: stderr ?? "" });
      }
    );
  });
}

// Defense-in-depth static checks (NOT a replacement for container/OS sandboxing).
const RESTRICTED_PY_MODULES = new Set([
  "os", "sys", "subprocess", "socket", "urllib", "http", "requests",
  "shutil", "pathlib", "ctypes", "importlib", "builtins", "signal",
  "pty", "fcntl", "multiprocessing", "threading", "pickle", "marshal",
  "tempfile", "glob", "webbrowser", "ftplib", "smtplib", "ssl", "sqlite3",
  "inspect", "gc", "code", "codecs", "io",
]);

const PYTHON_BLOCKLIST: { pattern: RegExp; reason: string }[] = [
  { pattern: /\b__import__\s*\(/, reason: "Dynamic __import__ is blocked" },
  { pattern: /\bopen\s*\(/, reason: "File I/O (open) is blocked" },
  { pattern: /\b(?:eval|exec|compile|breakpoint|input)\s*\(/, reason: "Dynamic/interactive code execution is blocked" },
  { pattern: /\b(?:globals|locals|vars|dir)\s*\(/, reason: "Introspection calls are blocked" },
  { pattern: /\b(?:gi_frame|cr_frame|ag_frame|tb_frame|f_back|f_globals|f_locals|f_builtins|f_code)\b/, reason: "Frame introspection is blocked" },
  { pattern: /\b__(?:builtins|subclasses|class|bases|mro|globals|code|dict|import__)__\b/, reason: "Dunder attribute access is blocked" },
];

export function checkPythonSafety(code: string): string | null {
  // Check both `from X import ...` and comma-separated `import a, b as c`
  const fromMatches = code.matchAll(/\bfrom\s+([A-Za-z_][A-Za-z0-9_.]*)\s+import\b/g);
  for (const m of fromMatches) {
    const rootMod = m[1].split(".")[0];
    if (RESTRICTED_PY_MODULES.has(rootMod)) {
      return `Blocked for security: Restricted module import (${rootMod}).`;
    }
  }
  const importMatches = code.matchAll(/\bimport\s+([^\n;#]+)/g);
  for (const m of importMatches) {
    const parts = m[1].split(",");
    for (const part of parts) {
      const modToken = part.trim().split(/\s+/)[0];
      const rootMod = modToken?.split(".")[0];
      if (rootMod && RESTRICTED_PY_MODULES.has(rootMod)) {
        return `Blocked for security: Restricted module import (${rootMod}).`;
      }
    }
  }
  for (const rule of PYTHON_BLOCKLIST) {
    if (rule.pattern.test(code)) {
      return `Blocked for security: ${rule.reason}.`;
    }
  }
  return null;
}

const CPP_BLOCKLIST: { pattern: RegExp; reason: string }[] = [
  { pattern: /\b(?:system|popen|_popen|execv|execvp|execl|execlp|fork|vfork)\s*\(/, reason: "Process execution is blocked" },
  { pattern: /#\s*include\s*[<"](?:filesystem|sys\/socket\.h|winsock\d?\.h|windows\.h|unistd\.h|netdb\.h|arpa\/inet\.h|fstream|process\.h)[>"]/i, reason: "Restricted header include" },
  { pattern: /\b(?:fopen|freopen|remove|rename|getenv)\s*\(/, reason: "File/environment access is blocked" },
  { pattern: /\b(?:std::)?(?:ifstream|ofstream|fstream)\b/, reason: "File stream access is blocked" },
  { pattern: /\b(?:__asm__|asm)\s*\(/, reason: "Inline assembly is blocked" },
];

export function checkCppSafety(code: string): string | null {
  for (const rule of CPP_BLOCKLIST) {
    if (rule.pattern.test(code)) {
      return `Blocked for security: ${rule.reason}.`;
    }
  }
  return null;
}

const JAVA_BLOCKLIST: { pattern: RegExp; reason: string }[] = [
  { pattern: /\bRuntime\s*\.\s*getRuntime\b|\bProcessBuilder\b/, reason: "Process execution is blocked" },
  { pattern: /\bjava\s*\.\s*(?:io\s*\.\s*(?:File|RandomAccessFile|PrintWriter)|nio\s*\.\s*file|net\s*\.|lang\s*\.\s*reflect)|javax\s*\.\s*script/, reason: "Restricted package access" },
  { pattern: /\b(?:File|Files|Paths|FileReader|FileWriter|FileInputStream|FileOutputStream|PrintWriter|Socket|ServerSocket|URL|URLClassLoader|URLConnection|ScriptEngine|ScriptEngineManager|Desktop)\b/, reason: "File/network/script I/O is blocked" },
  { pattern: /\bSystem\s*\.\s*(?:getenv|getProperty|getProperties|exit|load|loadLibrary)\b/, reason: "Restricted System call" },
  { pattern: /\bClass\s*\.\s*forName\b/, reason: "Reflection Class.forName is blocked" },
];

export function checkJavaSafety(code: string): string | null {
  for (const rule of JAVA_BLOCKLIST) {
    if (rule.pattern.test(code)) {
      return `Blocked for security: ${rule.reason}.`;
    }
  }
  return null;
}
