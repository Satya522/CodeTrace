import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/backend/lib/auth";
import { prisma } from "@/backend/lib/prisma";

const MAX_TITLE_LENGTH = 120;
const MAX_CODE_LENGTH = 50000;
const MAX_LANG_LENGTH = 32;

async function getAuthorizedUserId(): Promise<string | null> {
  const session = await getServerSession(authOptions);
  return (session?.user as { id?: string } | undefined)?.id ?? null;
}

export async function GET(
  _req: Request,
  context: { params: { id: string } }
) {
  try {
    const userId = await getAuthorizedUserId();
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const snippet = await prisma.snippet.findFirst({
      where: { id: context.params.id, userId },
    });
    if (!snippet) {
      return NextResponse.json({ error: "Snippet not found" }, { status: 404 });
    }

    return NextResponse.json({ snippet });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PUT(
  req: Request,
  context: { params: { id: string } }
) {
  try {
    const userId = await getAuthorizedUserId();
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const existing = await prisma.snippet.findFirst({
      where: { id: context.params.id, userId },
    });
    if (!existing) {
      return NextResponse.json({ error: "Snippet not found" }, { status: 404 });
    }

    const body = await req.json().catch(() => null);
    const data: { title?: string; code?: string; language?: string } = {};

    if (body?.title !== undefined) {
      if (typeof body.title !== "string" || !body.title.trim() || body.title.trim().length > MAX_TITLE_LENGTH) {
        return NextResponse.json({ error: `Title must be 1-${MAX_TITLE_LENGTH} chars` }, { status: 400 });
      }
      data.title = body.title.trim();
    }
    if (body?.code !== undefined) {
      if (typeof body.code !== "string" || !body.code || body.code.length > MAX_CODE_LENGTH) {
        return NextResponse.json({ error: `Code must be 1-${MAX_CODE_LENGTH} chars` }, { status: 400 });
      }
      data.code = body.code;
    }
    if (body?.language !== undefined) {
      if (typeof body.language !== "string" || !body.language.trim() || body.language.trim().length > MAX_LANG_LENGTH) {
        return NextResponse.json({ error: "Invalid language" }, { status: 400 });
      }
      data.language = body.language.trim().toLowerCase();
    }

    if (Object.keys(data).length === 0) {
      return NextResponse.json({ error: "No valid fields provided to update" }, { status: 400 });
    }

    const snippet = await prisma.snippet.update({
      where: { id: existing.id },
      data,
    });

    return NextResponse.json({ snippet });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  context: { params: { id: string } }
) {
  try {
    const userId = await getAuthorizedUserId();
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const existing = await prisma.snippet.findFirst({
      where: { id: context.params.id, userId },
    });
    if (!existing) {
      return NextResponse.json({ error: "Snippet not found" }, { status: 404 });
    }

    await prisma.snippet.delete({ where: { id: existing.id } });
    return NextResponse.json({ ok: true });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
