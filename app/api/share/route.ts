import { NextResponse } from "next/server";
import { prisma } from "@/backend/lib/prisma";

const MAX_CODE_LENGTH = 50000;
const MAX_LANG_LENGTH = 32;

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    const code = typeof body?.code === "string" ? body.code : "";
    const language = typeof body?.language === "string" ? body.language.trim().toLowerCase() : "";

    if (!code || !language) {
      return NextResponse.json({ error: "Missing code or language" }, { status: 400 });
    }
    if (code.length > MAX_CODE_LENGTH) {
      return NextResponse.json({ error: `Code too long (max ${MAX_CODE_LENGTH} chars)` }, { status: 400 });
    }
    if (language.length > MAX_LANG_LENGTH) {
      return NextResponse.json({ error: "Invalid language" }, { status: 400 });
    }

    const shared = await prisma.sharedSnippet.create({
      data: { code, language },
      select: { id: true, language: true, createdAt: true },
    });

    return NextResponse.json(
      { id: shared.id, path: `/s/${shared.id}`, language: shared.language, createdAt: shared.createdAt },
      { status: 201 }
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to create share link";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
