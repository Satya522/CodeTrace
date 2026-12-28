"use client";

import { transform } from "sucrase";
import type { ExecutionStep, ExecutionTrace } from "@/frontend/types";

interface WorkerResponse {
  requestId: string;
  ok: boolean;
  steps: ExecutionStep[];
  error: string | null;
}

let jsWorker: Worker | null = null;

function getWorker(): Worker {
  if (!jsWorker) {
    jsWorker = new Worker(new URL("../../database/workers/jsInterpreter.worker.ts", import.meta.url), {
      type: "module",
    });
  }
  return jsWorker;
}

/**
 * Strip TypeScript syntax (types, interfaces, enums, as-casts) so the JS AST
 * interpreter can trace TypeScript code directly in the browser.
 */
export function transpileIfTypeScript(code: string, language = "javascript"): string {
  if (language.toLowerCase() !== "typescript") return code;
  const result = transform(code, {
    transforms: ["typescript"],
    disableESTransforms: true,
    keepUnusedImports: true,
  });
  return result.code;
}

export function runJsTrace(code: string, language = "javascript"): Promise<ExecutionTrace> {
  return new Promise((resolve, reject) => {
    let runnableCode: string;
    try {
      runnableCode = transpileIfTypeScript(code, language);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "TypeScript transpilation failed.";
      reject(new Error(`TypeScript Syntax Error: ${message}`));
      return;
    }

    let w: Worker;
    try {
      w = getWorker();
    } catch (err: unknown) {
      reject(err instanceof Error ? err : new Error("Failed to start JavaScript Web Worker."));
      return;
    }

    const requestId = crypto.randomUUID();
    let timeoutId: ReturnType<typeof setTimeout>;

    const cleanup = () => {
      clearTimeout(timeoutId);
      w.removeEventListener("message", handleMessage);
      w.removeEventListener("error", handleError);
    };

    const handleMessage = (event: MessageEvent<WorkerResponse>) => {
      if (event.data.requestId !== requestId) return;
      cleanup();

      if (!event.data.ok) {
        reject(new Error(event.data.error ?? "Unknown JS Interpreter worker error"));
        return;
      }

      resolve({
        language,
        mode: "live",
        steps: event.data.steps,
        error: event.data.error ?? undefined,
      });
    };

    const handleError = (event: ErrorEvent) => {
      cleanup();
      w.terminate();
      jsWorker = null;
      reject(new Error(event.message || "Failed to load JavaScript Interpreter Web Worker."));
    };

    timeoutId = setTimeout(() => {
      cleanup();
      w.terminate();
      jsWorker = null;
      reject(new Error("Execution timeout: JavaScript code took too long to run (possible infinite loop)."));
    }, 30000);

    w.addEventListener("message", handleMessage);
    w.addEventListener("error", handleError);
    w.postMessage({ code: runnableCode, requestId });
  });
}
