import { NextResponse } from "next/server";
import { prisma } from "@/backend/lib/prisma";

export async function GET(
  _req: Request,
  context: { params: { id: string } }
) {
  try {
    const shared = await prisma.sharedSnippet.findUnique({
      where: { id: context.params.id },
      select: { id: true, code: true, language: true, createdAt: true },
    });

    if (!shared) {
      return NextResponse.json({ error: "Shared snippet not found" }, { status: 404 });
    }

    return NextResponse.json({ snippet: shared });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
