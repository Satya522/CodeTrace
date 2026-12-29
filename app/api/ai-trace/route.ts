import { NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { checkRateLimit, getClientIp } from "@/backend/lib/rateLimit";

const AI_TRACE_LIMIT = 10;
const WINDOW_MS = 60_000;

export async function POST(req: Request) {
  try {
    const rate = checkRateLimit("ai-trace", getClientIp(req), AI_TRACE_LIMIT, WINDOW_MS);
    if (!rate.allowed) {
      return NextResponse.json(
        { ok: false, error: `Rate limit exceeded. Try again in ${rate.retryAfterSeconds}s.` },
        { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
      );
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { ok: false, error: "GEMINI_API_KEY is missing in environment variables" },
        { status: 500 }
      );
    }

    const body = await req.json().catch(() => null);
    const code = typeof body?.code === "string" ? body.code : "";

    if (!code.trim()) {
      return NextResponse.json({ ok: false, error: "No code provided" }, { status: 400 });
    }

    const genAI = new GoogleGenerativeAI(apiKey);
    const modelName = process.env.GEMINI_MODEL || "gemini-flash-lite-latest";
    const model = genAI.getGenerativeModel({
      model: modelName,
      generationConfig: {
        responseMimeType: "application/json",
        temperature: 0,
      },
    });

    const prompt = `Act as an expert code debugger. Dry run the provided code step-by-step.
Return a JSON object containing a "trace" array, where each object represents a single execution step.
The JSON schema MUST match:
{
  "trace": [
    {
      "step": (integer) Step sequence number starting from 1,
      "line": (integer) The exact line number currently being executed,
      "code": (string) The snippet of code on that line,
      "explanation": (string) A very short, 1-sentence explanation of what this line is doing,
      "memory": (object) Key-value pairs of all variables and their current values in memory at this step
    }
  ]
}
Return ONLY the raw JSON object, with no markdown fences or extra text.

Code:
${code}`;

    const result = await model.generateContent(prompt);
    let text = result.response.text().trim();
    text = text.replace(/^\s*```json\s*/i, "").replace(/```\s*$/i, "").trim();

    if (!text) {
      throw new Error("No response text from Gemini");
    }

    const jsonResponse = JSON.parse(text);
    const jsonTrace = Array.isArray(jsonResponse?.trace) ? jsonResponse.trace : [];

    return NextResponse.json({ ok: true, trace: jsonTrace });
  } catch (err: unknown) {
    console.error("AI Trace Error:", err);
    const message = err instanceof Error ? err.message : "Failed to generate AI trace";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
