import { describe, it, expect } from "vitest";
import { runJsInterpreter } from "@/database/workers/jsInterpreter.worker";
import { transpileIfTypeScript } from "@/frontend/engines/jsEngine";

describe("jsInterpreter + TypeScript transpiler", () => {
  it("supports += loops, displays loop variable i, and captures console.log", () => {
    const steps = runJsInterpreter(`
      const nums = [5, 2, 8, 1];
      let total = 0;
      for (let i = 0; i < nums.length; i++) {
        total += nums[i];
      }
      console.log("Total:", total);
    `);

    const last = steps[steps.length - 1];
    const totalVar = last.stack[0].variables.find((v) => v.name === "total");
    expect(totalVar?.value).toBe("16");
    expect(last.consoleOutput).toBe("Total: 16");

    // Verify block-scoped loop variable `i` is visible inside loop snapshots
    const hasLoopI = steps.some((s) => s.stack[0].variables.some((v) => v.name === "i"));
    expect(hasLoopI).toBe(true);
  });

  it("supports for...of, arrow functions, map/filter, template literals, and ternary/logical ops", () => {
    const steps = runJsInterpreter(`
      const arr = [1, 2, 3, 4];
      const doubled = arr.map((x) => x * 2);
      const evens = doubled.filter((x) => x >= 6);
      let sum = 0;
      for (const n of evens) {
        sum += n;
      }
      const label = sum > 10 ? "big" : "small";
      console.log(\`sum=\${sum} (\${label})\`);
    `);

    const last = steps[steps.length - 1];
    expect(last.consoleOutput).toBe("sum=14 (big)");
  });

  it("strips TypeScript types so TS code traces cleanly", () => {
    const tsCode = `
      interface User { name: string; score: number; }
      const add = (a: number, b: number): number => a + b;
      const result: number = add(10, 25);
      console.log("TS:", result);
    `;
    const jsCode = transpileIfTypeScript(tsCode, "typescript");
    const steps = runJsInterpreter(jsCode);
    const last = steps[steps.length - 1];
    expect(last.consoleOutput).toBe("TS: 35");
  });
});
