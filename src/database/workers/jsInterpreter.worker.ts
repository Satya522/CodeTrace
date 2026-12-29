import { runJsInterpreter } from "./jsInterpreterCore";

interface WorkerRequest {
  code: string;
  requestId: string;
}

self.onmessage = (e: MessageEvent<WorkerRequest>) => {
  const { code, requestId } = e.data;
  try {
    const steps = runJsInterpreter(code);
    self.postMessage({ requestId, ok: true, steps, error: null });
  } catch (err: any) {
    self.postMessage({
      requestId,
      ok: false,
      steps: [],
      error: err?.message ?? "JS Execution Error",
    });
  }
};
