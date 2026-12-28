import { describe, it, expect } from "vitest";
import { hashPassword, verifyPassword } from "@/backend/lib/password";

describe("password hashing", () => {
  it("produces unique salted scrypt hashes and verifies correctly", () => {
    const h1 = hashPassword("StrongPass123!");
    const h2 = hashPassword("StrongPass123!");

    expect(h1.startsWith("scrypt:")).toBe(true);
    expect(h1).not.toBe(h2);
    expect(verifyPassword("StrongPass123!", h1)).toBe(true);
    expect(verifyPassword("WrongPass!", h1)).toBe(false);
    expect(verifyPassword("StrongPass123!", "StrongPass123!")).toBe(false);
    expect(verifyPassword("", h1)).toBe(false);
  });
});
