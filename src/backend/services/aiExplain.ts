import { GoogleGenerativeAI } from "@google/generative-ai";
import type { ExecutionStep } from "@/frontend/types";

export async function explainStepDetailed(code: string, language: string, step: ExecutionStep) {
  const apiKey = process.env.GEMINI_API_KEY || "";
  if (!apiKey) {
    return {
      en: "Detailed explanation unavailable. (No GEMINI_API_KEY found in .env)",
      hi: "विस्तृत विवरण अनुपलब्ध। (.env में GEMINI_API_KEY नहीं मिली)",
    };
  }

  const genAI = new GoogleGenerativeAI(apiKey);
  const modelName = process.env.GEMINI_MODEL || "gemini-2.5-flash";

  const prompt = `You are an expert CS tutor.
The user is stepping through a ${language} program.
Here is the full source code:
\`\`\`${language}
${code}
\`\`\`

The user is currently at line ${step.line}.
The current state of the stack is:
${JSON.stringify(step.stack, null, 2)}
The current state of the heap is:
${JSON.stringify(step.heap, null, 2)}

Provide a highly detailed, insightful explanation of what is happening at this exact moment in the code.
Do NOT just repeat the line of code. Explain WHY it is happening, what the variables mean in this context, and what the immediate consequence will be.
If there's an interesting algorithmic property or invariant being maintained here, mention it!

Return ONLY a valid JSON object with the following schema:
{
  "en": "Your detailed explanation in English",
  "hi": "The exact same detailed explanation translated to Hindi"
}
`;

  const model = genAI.getGenerativeModel({ model: modelName });
  const result = await model.generateContent(prompt);
  let text = result.response.text();
  text = text.replace(/^\s*```json\s*/i, "").replace(/```\s*$/i, "").trim();

  try {
    const parsed = JSON.parse(text);
    if (typeof parsed?.en === "string" && typeof parsed?.hi === "string") {
      return { en: parsed.en, hi: parsed.hi };
    }
  } catch {
    // Fall back to returning the raw text cleanly if Gemini didn't emit strict JSON
  }

  return {
    en: text || "Could not generate an explanation for this step.",
    hi: text || "इस चरण के लिए विवरण उत्पन्न नहीं किया जा सका।",
  };
}
