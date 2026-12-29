export interface CodeExample {
  id: string;
  name: string;
  language: "javascript" | "python" | "sql" | "nosql" | "cpp" | "c" | "typescript" | "java";
  code: string;
}

export const EXAMPLES: CodeExample[] = [
  {
    id: "javascript",
    name: "JavaScript",
    language: "javascript",
    code: `const nums = [5, 2, 8, 1];\nlet total = 0;\nfor (let i = 0; i < nums.length; i++) {\n  total += nums[i];\n}\nconsole.log("Total:", total);\n`
  },
  {
    id: "python",
    name: "Python",
    language: "python",
    code: `nums = [5, 2, 8, 1]\ntotal = 0\nfor n in nums:\n    total += n\nprint("Total:", total)\n`
  },
  {
    id: "typescript",
    name: "TypeScript",
    language: "typescript" as any,
    code: `const add = (a: number, b: number): number => a + b;\nconst result: number = add(10, 25);\nconsole.log("TS:", result);\n`
  },
  {
    id: "java",
    name: "Java",
    language: "java",
    code: `public class Main {\n    public static void main(String[] args) {\n        System.out.println("Hello World!");\n    }\n}`
  },
  {
    id: "cpp",
    name: "C++",
    language: "cpp",
    code: `#include <iostream>\nusing namespace std;\n\nint main() {\n    cout << "Hello from C++!" << endl;\n    return 0;\n}`
  },
  {
    id: "c",
    name: "C",
    language: "c",
    code: `#include <stdio.h>\n\nint main() {\n    printf("Hello from C!\\n");\n    return 0;\n}`
  },
  {
    id: "sql",
    name: "SQL (SQLite)",
    language: "sql",
    code: `CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT, role TEXT);\nINSERT INTO users (id, name, role) VALUES (1, 'Alice', 'Admin');\nINSERT INTO users (id, name, role) VALUES (2, 'Bob', 'Engineer');\nSELECT * FROM users;\n`
  },
  {
    id: "nosql",
    name: "MongoDB",
    language: "nosql",
    code: `// MongoDB-style queries\ndb.users.insertOne({ name: "Alice", age: 25, role: "developer" });\ndb.users.insertMany([{ name: "Bob", age: 30 }, { name: "Charlie", age: 35 }]);\ndb.users.updateOne({ name: "Alice" }, { $set: { role: "senior" }, $inc: { age: 1 } });\ndb.users.deleteOne({ name: "Bob" });\ndb.users.find({ age: { $gte: 26 } });\n`
  }
];
