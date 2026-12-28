"use client";

import type { ExecutionStep, ExecutionTrace } from "@/frontend/types";

const PYODIDE_CDN = "https://cdn.jsdelivr.net/pyodide/v0.27.4/full/";

let pyodidePromise: Promise<any> | null = null;

function loadPyodideScript(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined") {
      reject(new Error("Pyodide can only run in the browser."));
      return;
    }
    if ((window as any).loadPyodide) {
      resolve();
      return;
    }
    const existing = document.getElementById("codetrace-pyodide-script") as HTMLScriptElement | null;
    if (existing) {
      existing.addEventListener("load", () => resolve());
      existing.addEventListener("error", () => reject(new Error("Failed to load Pyodide script.")));
      return;
    }
    const script = document.createElement("script");
    script.id = "codetrace-pyodide-script";
    script.src = `${PYODIDE_CDN}pyodide.js`;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Failed to load Pyodide from CDN."));
    document.head.appendChild(script);
  });
}

async function getPyodide(): Promise<any> {
  if (!pyodidePromise) {
    pyodidePromise = (async () => {
      await loadPyodideScript();
      return (window as any).loadPyodide({ indexURL: PYODIDE_CDN });
    })();
  }
  return pyodidePromise;
}

const PYODIDE_TRACER = `
import sys, json, io

def __ct_run_trace(user_code):
    trace_data = []
    output_buffer = io.StringIO()
    original_stdout = sys.stdout
    source_lines = user_code.split("\\n")
    MAX_STEPS = 1000

    def serialize_value(val, current_heap, var_name):
        if isinstance(val, (int, float, str, bool, type(None))):
            return {"value": str(val), "isReference": False}
        elif isinstance(val, (list, tuple, dict, set)):
            obj_id = f"obj_{id(val)}"
            try:
                data_str = json.dumps(list(val) if isinstance(val, (set, tuple)) else val)
            except Exception:
                data_str = str(val)
            current_heap[obj_id] = {
                "id": obj_id,
                "type": type(val).__name__,
                "data": data_str,
                "isOrphaned": False,
                "address": obj_id,
                "referencedBy": [var_name],
                "structureKind": "generic"
            }
            return {"value": type(val).__name__, "isReference": True, "address": obj_id, "type": type(val).__name__}
        return {"value": str(val), "isReference": False}

    def trace_calls(frame, event, arg):
        if frame.f_code.co_filename != "main.py":
            return trace_calls
        if event in ("line", "call", "return"):
            if len(trace_data) >= MAX_STEPS:
                raise RuntimeError(f"Execution exceeded maximum step limit ({MAX_STEPS}).")
            current_heap = {}
            stack_frames = []
            curr = frame
            while curr is not None and curr.f_code.co_filename == "main.py":
                variables = []
                for name, val in curr.f_locals.items():
                    if name.startswith("__") or name in ("sys", "json", "io"):
                        continue
                    info = serialize_value(val, current_heap, name)
                    vd = {
                        "name": name,
                        "type": type(val).__name__,
                        "value": info["value"],
                        "isReference": info["isReference"],
                    }
                    if "address" in info:
                        vd["address"] = info["address"]
                    variables.append(vd)
                sf = {
                    "id": f"frame_{curr.f_code.co_name}_{id(curr)}",
                    "name": curr.f_code.co_name,
                    "variables": variables,
                }
                if curr.f_back and curr.f_back.f_code.co_filename == "main.py":
                    sf["parentCallId"] = f"frame_{curr.f_back.f_code.co_name}_{id(curr.f_back)}"
                stack_frames.append(sf)
                curr = curr.f_back

            current_stdout = output_buffer.getvalue()
            output_buffer.truncate(0)
            output_buffer.seek(0)

            if event == "return" and stack_frames:
                ret_info = serialize_value(arg, current_heap, "return")
                stack_frames[0]["returnValue"] = ret_info["value"]

            func_names = [f["name"] for f in stack_frames]
            is_recursive = func_names.count(frame.f_code.co_name) > 1
            if stack_frames:
                stack_frames[0]["isRecursiveCall"] = is_recursive

            src_line = source_lines[frame.f_lineno - 1] if 0 < frame.f_lineno <= len(source_lines) else ""
            prev = trace_data[-1]["counters"] if trace_data else {"comparisons": 0, "swaps": 0, "arrayAccesses": 0, "recursiveCalls": 0}
            trace_data.append({
                "step": len(trace_data) + 1,
                "line": frame.f_lineno,
                "explanation": {"en": f"Executed line {frame.f_lineno}", "hi": f"लाइन {frame.f_lineno} निष्पादित की गई"},
                "stack": stack_frames,
                "heap": list(current_heap.values()),
                "consoleOutput": current_stdout if current_stdout else None,
                "counters": {
                    "comparisons": prev["comparisons"] + (1 if any(op in src_line for op in ("<", ">", "==", "!=", "<=", ">=")) and ("if " in src_line or "while " in src_line) else 0),
                    "swaps": prev["swaps"] + (1 if "temp" in src_line or "swap" in src_line else 0),
                    "arrayAccesses": prev["arrayAccesses"] + (1 if "[" in src_line and "]" in src_line else 0),
                    "recursiveCalls": prev["recursiveCalls"] + (1 if is_recursive and event == "call" else 0),
                },
                "systemLog": "pyodide-wasm",
            })
        return trace_calls

    try:
        sys.stdout = output_buffer
        compiled = compile(user_code, "main.py", "exec")
        sys.settrace(trace_calls)
        exec(compiled, {"__name__": "__main__"})
    except Exception as e:
        trace_data.append({
            "step": len(trace_data) + 1,
            "line": 1,
            "explanation": {"en": f"Runtime Error: {e}", "hi": f"रनटाइम त्रुटि: {e}"},
            "stack": [],
            "heap": [],
            "consoleOutput": f"Error: {e}",
            "counters": {"comparisons": 0, "swaps": 0, "arrayAccesses": 0, "recursiveCalls": 0},
            "systemLog": f"Runtime Error: {e}",
        })
    finally:
        sys.settrace(None)
        sys.stdout = original_stdout

    return json.dumps(trace_data)
`;

/**
 * Run Python step-by-step tracing entirely in the browser using Pyodide (WASM).
 * Zero server RCE risk and works on serverless platforms like Vercel.
 */
export async function runPyodideTrace(code: string): Promise<ExecutionTrace> {
  try {
    const pyodide = await getPyodide();
    await pyodide.runPythonAsync(PYODIDE_TRACER);
    pyodide.globals.set("__ct_user_code", code);
    const jsonResult: string = await pyodide.runPythonAsync("__ct_run_trace(__ct_user_code)");
    const steps: ExecutionStep[] = JSON.parse(jsonResult);
    return { language: "python", mode: "live", steps };
  } catch (err: unknown) {
    return {
      language: "python",
      mode: "live",
      steps: [],
      error: err instanceof Error ? err.message : "Failed to run Python in Pyodide WASM.",
    };
  }
}
