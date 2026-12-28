import { NextResponse } from "next/server";
import { prisma } from "@/backend/lib/prisma";
import { hashPassword } from "@/backend/lib/password";

const USERNAME_REGEX = /^[a-zA-Z0-9_-]{3,32}$/;
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 128;

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    const username = typeof body?.username === "string" ? body.username.trim() : "";
    const password = typeof body?.password === "string" ? body.password : "";

    if (!USERNAME_REGEX.test(username)) {
      return NextResponse.json(
        { error: "Username must be 3-32 characters (letters, numbers, _ or -)." },
        { status: 400 }
      );
    }

    if (password.length < MIN_PASSWORD_LENGTH || password.length > MAX_PASSWORD_LENGTH) {
      return NextResponse.json(
        { error: `Password must be between ${MIN_PASSWORD_LENGTH} and ${MAX_PASSWORD_LENGTH} characters.` },
        { status: 400 }
      );
    }

    const existing = await prisma.user.findUnique({ where: { username } });
    if (existing) {
      return NextResponse.json({ error: "Username is already taken." }, { status: 409 });
    }

    const user = await prisma.user.create({
      data: {
        username,
        password: hashPassword(password),
      },
      select: {
        id: true,
        username: true,
      },
    });

    return NextResponse.json({ user }, { status: 201 });
  } catch (err: unknown) {
    console.error("Registration error:", err);
    return NextResponse.json({ error: "Failed to create account." }, { status: 500 });
  }
}
