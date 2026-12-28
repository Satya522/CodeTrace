import { describe, it, expect } from "vitest";
import { executeNoSql } from "@/database/engines/nosqlEngine";

describe("executeNoSql safe parser", () => {
  it("runs CRUD operations and preserves URLs/semicolons inside strings", () => {
    const res = executeNoSql(`
      // seed
      db.users.insertOne({ name: "Alice", age: 25, url: "https://example.com;ok" });
      db.users.insertMany([{ name: 'Bob', age: 30 }, { name: "Carol", age: 35 }]);
      db.users.updateOne({ name: "Alice" }, { $set: { role: "admin" }, $inc: { age: 1 } });
      db.collection("users").deleteOne({ name: "Bob" });
      db.users.find({ age: { $gte: 26 } });
    `);

    expect(res.error).toBeUndefined();
    expect(res.steps.length).toBe(5);
    const docs = (res.steps[4] as any).collections[0].documents;
    expect(docs.length).toBe(2);
    expect(docs[0].age).toBe(26);
    expect(docs[0].role).toBe("admin");
    expect(docs[0].url).toBe("https://example.com;ok");
  });

  it("blocks injection, prototype pollution, and excessive nesting", () => {
    expect(executeNoSql(`db.users.insertOne({ x: (function(){ return 1; })() });`).error).toBeTruthy();
    expect(executeNoSql(`db.users.insertOne({ __proto__: { polluted: true } });`).error).toBeTruthy();
    expect(executeNoSql(`db.constructor.insertOne({ a: 1 });`).error).toBeTruthy();
    expect(executeNoSql(`globalThis.process.exit(1);`).error).toBeTruthy();

    const deep = "{a:".repeat(40) + "1" + "}".repeat(40);
    expect(executeNoSql(`db.users.insertOne(${deep});`).error).toContain("nesting depth");
  });
});
