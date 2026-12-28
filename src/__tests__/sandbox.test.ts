import { describe, it, expect } from "vitest";
import {
  checkPythonSafety,
  checkCppSafety,
  checkJavaSafety,
  getSafeChildEnv,
} from "@/backend/lib/sandbox";

describe("sandbox safety checks", () => {
  it("strips server secrets from child environment", () => {
    process.env.GROQ_API_KEY = "test-groq-secret";
    process.env.NEXTAUTH_SECRET = "test-nextauth-secret";
    process.env.DATABASE_URL = "file:./dev.db";

    const env = getSafeChildEnv();
    expect(env.GROQ_API_KEY).toBeUndefined();
    expect(env.NEXTAUTH_SECRET).toBeUndefined();
    expect(env.DATABASE_URL).toBeUndefined();
  });

  it("blocks dangerous Python imports and frame escapes", () => {
    expect(checkPythonSafety("import math\nfrom collections import deque")).toBeNull();
    expect(checkPythonSafety("import os\nprint(os.environ)")).not.toBeNull();
    expect(checkPythonSafety("import math, os")).not.toBeNull();
    expect(checkPythonSafety("from os import system")).not.toBeNull();
    expect(checkPythonSafety("def g(): yield 1\ng().gi_frame.f_back")).not.toBeNull();
    expect(checkPythonSafety("open('/etc/passwd')")).not.toBeNull();
  });

  it("blocks dangerous C++ and Java APIs", () => {
    expect(checkCppSafety("#include <iostream>\nint main(){ return 0; }")).toBeNull();
    expect(checkCppSafety('#include <cstdlib>\nint main(){ system("whoami"); }')).not.toBeNull();
    expect(checkCppSafety("#include <fstream>\nint main(){}")).not.toBeNull();

    expect(checkJavaSafety("public class Main { public static void main(String[] a){} }")).toBeNull();
    expect(checkJavaSafety('Runtime.getRuntime().exec("whoami")')).not.toBeNull();
    expect(checkJavaSafety("import javax.script.ScriptEngine;")).not.toBeNull();
  });
});
