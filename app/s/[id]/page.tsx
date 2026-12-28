import React, { Suspense } from "react";
import { notFound } from "next/navigation";
import { Loader2 } from "lucide-react";
import { prisma } from "@/backend/lib/prisma";
import { CodeTraceApp } from "@/frontend/views/HomeView/CodeTraceApp";

export const dynamic = "force-dynamic";

export default async function SharedSnippetPage({
  params,
}: {
  params: { id: string };
}) {
  const shared = await prisma.sharedSnippet.findUnique({
    where: { id: params.id },
    select: { code: true, language: true },
  });

  if (!shared) {
    notFound();
  }

  return (
    <Suspense
      fallback={
        <div className="flex h-screen items-center justify-center bg-bg text-accentBlue">
          <Loader2 className="animate-spin" />
        </div>
      }
    >
      <CodeTraceApp initialCode={shared.code} initialLang={shared.language} />
    </Suspense>
  );
}
