import { NextResponse } from "next/server";
import { explainStepDetailed } from "@/backend/services/aiExplain";
import { checkRateLimit, getClientIp } from "@/backend/lib/rateLimit";

const AI_EXPLAIN_LIMIT = 20;
const WINDOW_MS = 60_000;

export async function POST(req: Request) {
  try {
    const rate = checkRateLimit("ai-explain", getClientIp(req), AI_EXPLAIN_LIMIT, WINDOW_MS);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: `Rate limit exceeded. Try again in ${rate.retryAfterSeconds}s.` },
        { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
      );
    }

    const { code, language, step } = await req.json();

    if (!code || !language || !step) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const explanation = await explainStepDetailed(code, language, step);
    return NextResponse.json({ explanation });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
