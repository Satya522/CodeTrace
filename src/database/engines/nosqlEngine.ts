import type { DatabaseTrace, NoSQLCollection, NoSQLStep } from "@/frontend/types";

const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const ALLOWED_METHODS = new Set([
  "insertOne",
  "insertMany",
  "updateOne",
  "updateMany",
  "deleteOne",
  "deleteMany",
  "find",
  "findOne",
]);

function isSafeKey(key: string): boolean {
  return !FORBIDDEN_KEYS.has(key);
}

function safeClone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value));
}

function matchesFilter(doc: Record<string, any>, filter: Record<string, any>): boolean {
  for (const key of Object.keys(filter)) {
    if (!isSafeKey(key)) return false;
    const expected = filter[key];
    const actual = doc[key];
    if (expected && typeof expected === "object" && !Array.isArray(expected)) {
      for (const op of Object.keys(expected)) {
        const target = expected[op];
        if (op === "$eq" && actual !== target) return false;
        if (op === "$ne" && actual === target) return false;
        if (op === "$gt" && !(actual > target)) return false;
        if (op === "$gte" && !(actual >= target)) return false;
        if (op === "$lt" && !(actual < target)) return false;
        if (op === "$lte" && !(actual <= target)) return false;
        if (op === "$in" && (!Array.isArray(target) || !target.includes(actual))) return false;
        if (op === "$nin" && (!Array.isArray(target) || target.includes(actual))) return false;
      }
    } else if (actual !== expected) {
      return false;
    }
  }
  return true;
}

function applyUpdate(doc: Record<string, any>, update: Record<string, any>): void {
  if (update.$set && typeof update.$set === "object") {
    for (const [k, v] of Object.entries(update.$set)) {
      if (isSafeKey(k)) doc[k] = safeClone(v);
    }
  }
  if (update.$inc && typeof update.$inc === "object") {
    for (const [k, v] of Object.entries(update.$inc)) {
      if (isSafeKey(k) && typeof v === "number") {
        doc[k] = (typeof doc[k] === "number" ? doc[k] : 0) + v;
      }
    }
  }
  if (update.$unset && typeof update.$unset === "object") {
    for (const k of Object.keys(update.$unset)) {
      if (isSafeKey(k)) delete doc[k];
    }
  }
}

/**
 * Safe recursive-descent parser for JSON / MongoDB-style object literals
 * (supports unquoted keys, single-quoted strings, trailing commas, nested objects/arrays).
 * Zero eval / zero new Function.
 */
const MAX_PARSE_DEPTH = 32;

class LiteralParser {
  private pos = 0;
  private depth = 0;
  private input: string;

  constructor(input: string) {
    this.input = input;
  }

  parseArgs(): any[] {
    const args: any[] = [];
    this.skipWhitespace();
    if (this.pos >= this.input.length) return args;

    while (this.pos < this.input.length) {
      args.push(this.parseValue());
      this.skipWhitespace();
      if (this.peek() === ",") {
        this.pos++;
        this.skipWhitespace();
        if (this.pos >= this.input.length) break;
      } else {
        break;
      }
    }

    this.skipWhitespace();
    if (this.pos < this.input.length) {
      throw new Error(`Unexpected token near "${this.input.slice(this.pos, this.pos + 16)}"`);
    }
    return args;
  }

  private peek(): string {
    return this.input[this.pos] ?? "";
  }

  private skipWhitespace(): void {
    while (this.pos < this.input.length && /\s/.test(this.input[this.pos])) {
      this.pos++;
    }
  }

  private parseValue(): any {
    this.skipWhitespace();
    const ch = this.peek();
    if (ch === "{") return this.parseObject();
    if (ch === "[") return this.parseArray();
    if (ch === '"' || ch === "'") return this.parseString();
    if (ch === "-" || (ch >= "0" && ch <= "9")) return this.parseNumber();

    const ident = this.parseIdentifier();
    if (ident === "true") return true;
    if (ident === "false") return false;
    if (ident === "null") return null;
    throw new Error(`Unsupported value token "${ident}"`);
  }

  private parseObject(): Record<string, any> {
    if (++this.depth > MAX_PARSE_DEPTH) {
      throw new Error(`Maximum nesting depth (${MAX_PARSE_DEPTH}) exceeded`);
    }
    this.pos++; // consume '{'
    const obj: Record<string, any> = {};
    this.skipWhitespace();
    if (this.peek() === "}") {
      this.pos++;
      this.depth--;
      return obj;
    }

    while (this.pos < this.input.length) {
      this.skipWhitespace();
      if (this.peek() === "}") {
        this.pos++;
        this.depth--;
        return obj;
      }

      const ch = this.peek();
      const key = ch === '"' || ch === "'" ? this.parseString() : this.parseIdentifier();
      if (!isSafeKey(key)) {
        throw new Error(`Forbidden object key "${key}"`);
      }

      this.skipWhitespace();
      if (this.peek() !== ":") {
        throw new Error(`Expected ':' after key "${key}"`);
      }
      this.pos++; // consume ':'

      const value = this.parseValue();
      obj[key] = value;

      this.skipWhitespace();
      if (this.peek() === ",") {
        this.pos++;
        continue;
      }
      if (this.peek() === "}") {
        this.pos++;
        this.depth--;
        return obj;
      }
      throw new Error(`Expected ',' or '}' in object literal`);
    }

    throw new Error("Unterminated object literal");
  }

  private parseArray(): any[] {
    if (++this.depth > MAX_PARSE_DEPTH) {
      throw new Error(`Maximum nesting depth (${MAX_PARSE_DEPTH}) exceeded`);
    }
    this.pos++; // consume '['
    const arr: any[] = [];
    this.skipWhitespace();
    if (this.peek() === "]") {
      this.pos++;
      this.depth--;
      return arr;
    }

    while (this.pos < this.input.length) {
      this.skipWhitespace();
      if (this.peek() === "]") {
        this.pos++;
        this.depth--;
        return arr;
      }

      arr.push(this.parseValue());
      this.skipWhitespace();
      if (this.peek() === ",") {
        this.pos++;
        continue;
      }
      if (this.peek() === "]") {
        this.pos++;
        this.depth--;
        return arr;
      }
      throw new Error("Expected ',' or ']' in array literal");
    }

    throw new Error("Unterminated array literal");
  }

  private parseString(): string {
    const quote = this.input[this.pos++];
    let result = "";
    while (this.pos < this.input.length) {
      const ch = this.input[this.pos++];
      if (ch === "\\") {
        const next = this.input[this.pos++];
        if (next === "n") result += "\n";
        else if (next === "r") result += "\r";
        else if (next === "t") result += "\t";
        else if (next === "\\" || next === '"' || next === "'") result += next;
        else if (next === "u") {
          const hex = this.input.slice(this.pos, this.pos + 4);
          if (!/^[0-9a-fA-F]{4}$/.test(hex)) throw new Error("Invalid unicode escape");
          result += String.fromCharCode(parseInt(hex, 16));
          this.pos += 4;
        } else {
          result += next ?? "";
        }
      } else if (ch === quote) {
        return result;
      } else {
        result += ch;
      }
    }
    throw new Error("Unterminated string literal");
  }

  private parseNumber(): number {
    const start = this.pos;
    if (this.peek() === "-") this.pos++;
    while (this.pos < this.input.length && this.input[this.pos] >= "0" && this.input[this.pos] <= "9") {
      this.pos++;
    }
    if (this.peek() === ".") {
      this.pos++;
      while (this.pos < this.input.length && this.input[this.pos] >= "0" && this.input[this.pos] <= "9") {
        this.pos++;
      }
    }
    const raw = this.input.slice(start, this.pos);
    const num = Number(raw);
    if (!Number.isFinite(num)) throw new Error(`Invalid number "${raw}"`);
    return num;
  }

  private parseIdentifier(): string {
    const start = this.pos;
    while (this.pos < this.input.length && /[A-Za-z0-9_$]/.test(this.input[this.pos])) {
      this.pos++;
    }
    if (this.pos === start) {
      throw new Error(`Unexpected character "${this.peek()}"`);
    }
    return this.input.slice(start, this.pos);
  }
}

interface ParsedStatement {
  collection: string;
  method: string;
  args: any[];
}

function parseNoSqlStatement(stmt: string): ParsedStatement {
  // Supports both:
  //   db.users.insertOne({ name: "Alice" })
  //   db.collection("users").insertOne({ name: "Alice" })
  const colMethodMatch = stmt.match(
    /^db\.collection\(\s*(['"])([A-Za-z0-9_-]+)\1\s*\)\.([A-Za-z]+)\(([\s\S]*)\)$/
  );
  const dotMatch = stmt.match(/^db\.([A-Za-z_][A-Za-z0-9_]*)\.([A-Za-z]+)\(([\s\S]*)\)$/);

  let collection = "";
  let method = "";
  let argsRaw = "";

  if (colMethodMatch) {
    collection = colMethodMatch[2];
    method = colMethodMatch[3];
    argsRaw = colMethodMatch[4];
  } else if (dotMatch) {
    collection = dotMatch[1];
    method = dotMatch[2];
    argsRaw = dotMatch[3];
  } else {
    throw new Error(`Unsupported NoSQL statement syntax: "${stmt.slice(0, 60)}"`);
  }

  if (!isSafeKey(collection)) {
    throw new Error(`Forbidden collection name "${collection}"`);
  }
  if (!ALLOWED_METHODS.has(method)) {
    throw new Error(`Unsupported method "${method}". Allowed: ${Array.from(ALLOWED_METHODS).join(", ")}`);
  }

  const args = new LiteralParser(argsRaw).parseArgs();
  return { collection, method, args };
}

class NoSQLDatabase {
  collections: Map<string, Record<string, any>[]> = new Map();

  collection(name: string) {
    if (!this.collections.has(name)) {
      this.collections.set(name, []);
    }
    const col = this.collections.get(name)!;

    return {
      insertOne: (doc: Record<string, any>) => {
        if (!doc || typeof doc !== "object" || Array.isArray(doc)) {
          throw new Error("insertOne expects a document object");
        }
        const clone = safeClone(doc);
        if (!clone._id) clone._id = Math.random().toString(36).slice(2, 11);
        col.push(clone);
        return { insertedId: clone._id };
      },
      insertMany: (docs: Record<string, any>[]) => {
        if (!Array.isArray(docs)) {
          throw new Error("insertMany expects an array of documents");
        }
        for (const doc of docs) {
          if (!doc || typeof doc !== "object" || Array.isArray(doc)) {
            throw new Error("insertMany expects document objects");
          }
          const clone = safeClone(doc);
          if (!clone._id) clone._id = Math.random().toString(36).slice(2, 11);
          col.push(clone);
        }
        return { insertedCount: docs.length };
      },
      updateOne: (filter: Record<string, any> = {}, update: Record<string, any> = {}) => {
        const doc = col.find((d) => matchesFilter(d, filter));
        if (doc) applyUpdate(doc, update);
      },
      updateMany: (filter: Record<string, any> = {}, update: Record<string, any> = {}) => {
        for (const doc of col) {
          if (matchesFilter(doc, filter)) applyUpdate(doc, update);
        }
      },
      deleteOne: (filter: Record<string, any> = {}) => {
        const index = col.findIndex((d) => matchesFilter(d, filter));
        if (index !== -1) col.splice(index, 1);
      },
      deleteMany: (filter: Record<string, any> = {}) => {
        for (let i = col.length - 1; i >= 0; i--) {
          if (matchesFilter(col[i], filter)) col.splice(i, 1);
        }
      },
      find: (filter: Record<string, any> = {}) => col.filter((d) => matchesFilter(d, filter)),
      findOne: (filter: Record<string, any> = {}) => col.find((d) => matchesFilter(d, filter)) ?? null,
    };
  }
}

function splitNoSqlStatements(code: string): string[] {
  const statements: string[] = [];
  let current = "";
  let inQuote: string | null = null;
  for (let i = 0; i < code.length; i++) {
    const ch = code[i];
    const next = code[i + 1];
    if (inQuote) {
      current += ch;
      if (ch === "\\" && i + 1 < code.length) {
        current += code[++i];
      } else if (ch === inQuote) {
        inQuote = null;
      }
      continue;
    }
    if (ch === '"' || ch === "'") {
      inQuote = ch;
      current += ch;
      continue;
    }
    if (ch === "/" && next === "/") {
      while (i < code.length && code[i] !== "\n") i++;
      continue;
    }
    if (ch === ";") {
      const trimmed = current.trim();
      if (trimmed) statements.push(trimmed);
      current = "";
      continue;
    }
    current += ch;
  }
  const trailing = current.trim();
  if (trailing) statements.push(trailing);
  return statements;
}

export function executeNoSql(code: string): DatabaseTrace {
  const db = new NoSQLDatabase();
  const steps: NoSQLStep[] = [];

  const statements = splitNoSqlStatements(code);

  let stepCounter = 1;
  let lastError: string | undefined;

  for (const stmt of statements) {
    try {
      const { collection, method, args } = parseNoSqlStatement(stmt);
      const colHandle = db.collection(collection) as Record<string, (...a: any[]) => any>;
      colHandle[method](...args);

      const collectionsSnapshot: NoSQLCollection[] = [];
      for (const [name, docs] of db.collections.entries()) {
        collectionsSnapshot.push({
          name,
          documents: safeClone(docs),
        });
      }

      let verb = "Executed";
      if (method === "insertOne" || method === "insertMany") verb = "Inserted document(s)";
      else if (method === "updateOne" || method === "updateMany") verb = "Updated document(s)";
      else if (method === "deleteOne" || method === "deleteMany") verb = "Deleted document(s)";
      else if (method === "find" || method === "findOne") verb = "Queried document(s)";

      steps.push({
        step: stepCounter++,
        query: stmt,
        mode: "live",
        explanation: {
          en: `${verb} in collection "${collection}".`,
          hi: `कलेक्शन "${collection}" में ${verb === "Executed" ? "चलाया गया" : "बदलाव/क्वेरी की गई"}.`,
        },
        collections: collectionsSnapshot,
      });
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : "Invalid NoSQL statement";
      lastError = message;
      const collectionsSnapshot: NoSQLCollection[] = [];
      for (const [name, docs] of db.collections.entries()) {
        collectionsSnapshot.push({
          name,
          documents: safeClone(docs),
        });
      }
      steps.push({
        step: stepCounter++,
        query: stmt,
        mode: "live",
        explanation: {
          en: `Error: ${message}`,
          hi: `त्रुटि: ${message}`,
        },
        collections: collectionsSnapshot,
      });
    }
  }

  return {
    engine: "nosql",
    steps,
    ...(lastError ? { error: lastError } : {}),
  };
}
