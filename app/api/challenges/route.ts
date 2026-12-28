import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/backend/lib/prisma";

export const dynamic = "force-dynamic";

const DEFAULT_CHALLENGE = {
  id: "default-two-sum",
  title: "Two Sum",
  description: "Find two numbers that add up to a target.",
  difficulty: "Easy",
  language: "javascript",
  code: `function twoSum(nums, target) {
  const seen = new Map();
  for (let i = 0; i < nums.length; i++) {
    const need = target - nums[i];
    if (seen.has(need)) return [seen.get(need), i];
    seen.set(nums[i], i);
  }
  return [];
}`,
  questions: [
    {
      text: "What is the optimal time complexity for this problem?",
      options: ["O(1)", "O(log n)", "O(n)", "O(n^2)", "O(n log n)"],
      correctIndex: 2,
    },
    {
      text: "Which data structure is typically used for the optimal solution?",
      options: ["Array", "Linked List", "Hash Map", "Binary Tree"],
      correctIndex: 2,
    },
    {
      text: "Can the problem have multiple valid answers?",
      options: ["Yes, always", "No, exactly one solution is assumed", "Depends on the array", "I don't know"],
      correctIndex: 1,
    },
  ],
};

export async function GET(req: NextRequest) {
  try {
    const dateQuery = req.nextUrl.searchParams.get("date");
    const date = dateQuery ? new Date(dateQuery) : new Date();

    if (Number.isNaN(date.getTime())) {
      return NextResponse.json({ error: "Invalid date parameter" }, { status: 400 });
    }

    date.setUTCHours(0, 0, 0, 0);

    // Read-only lookup (never mutate DB on a GET request)
    const challenge = await prisma.challenge.findUnique({ where: { date } });

    if (!challenge) {
      return NextResponse.json(DEFAULT_CHALLENGE);
    }

    return NextResponse.json({
      id: challenge.id,
      title: challenge.title,
      description: challenge.description,
      difficulty: challenge.difficulty,
      language: challenge.language,
      code: challenge.initialCode,
      questions: DEFAULT_CHALLENGE.questions,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
