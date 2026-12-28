import * as acorn from "acorn";
import type {
  ExecutionStep,
  HeapObject,
  Variable,
  ComplexityCounters,
} from "@/frontend/types";

interface WorkerRequest {
  code: string;
  requestId: string;
}

class Environment {
  parent: Environment | null;
  vars: Record<string, any>;

  constructor(parent: Environment | null = null, vars: Record<string, any> = {}) {
    this.parent = parent;
    this.vars = vars;
  }

  get(name: string): any {
    if (name in this.vars) return this.vars[name];
    if (this.parent) return this.parent.get(name);
    return undefined;
  }

  set(name: string, value: any, init = false) {
    if (init) {
      this.vars[name] = value;
      return;
    }
    if (name in this.vars) {
      this.vars[name] = value;
    } else if (this.parent) {
      this.parent.set(name, value);
    } else {
      this.vars[name] = value;
    }
  }
}

const MAX_STEPS = 5000;

export class Interpreter {
  steps: ExecutionStep[] = [];
  counters: ComplexityCounters = {
    comparisons: 0,
    swaps: 0,
    recursiveCalls: 0,
    arrayAccesses: 0,
  };

  heap: Map<string, HeapObject> = new Map();
  heapCounter = 1;
  frameCounter = 1;

  stack: {
    id: string;
    name: string;
    env: Environment;
    blockEnvs: Environment[];
    parentCallId: string | null;
    node?: any;
    returnValue?: string;
  }[] = [];

  callNamesSeen = new Set<string>();
  pendingConsole: string[] = [];

  private currentFrame() {
    return this.stack[this.stack.length - 1];
  }

  private withBlockEnv<T>(env: Environment, fn: () => T): T {
    const frame = this.currentFrame();
    if (frame) frame.blockEnvs.push(env);
    try {
      return fn();
    } finally {
      if (frame) frame.blockEnvs.pop();
    }
  }

  private formatConsoleArg(val: any): string {
    if (val && typeof val === "object" && val.__address) {
      const heapObj = this.heap.get(val.__address);
      return heapObj ? heapObj.data : String(val.__address);
    }
    if (typeof val === "object" && val !== null) {
      try {
        return JSON.stringify(val);
      } catch {
        return String(val);
      }
    }
    return String(val);
  }

  private applyCompoundOp(operator: string, currentVal: any, rightVal: any): any {
    switch (operator) {
      case "=": return rightVal;
      case "+=": return currentVal + rightVal;
      case "-=": return currentVal - rightVal;
      case "*=": return currentVal * rightVal;
      case "/=": return currentVal / rightVal;
      case "%=": return currentVal % rightVal;
      case "**=": return currentVal ** rightVal;
      default: return rightVal;
    }
  }

  private isTruthy(val: any): boolean {
    if (val && typeof val === "object" && val.__address) return true;
    return Boolean(val);
  }

  allocateHeap(value: any, type: string): string {
    const address = `0x${this.heapCounter.toString(16).padStart(4, "0")}`;
    this.heapCounter++;

    let kind: HeapObject["structureKind"] = "generic";
    if (Array.isArray(value)) {
      kind = value.some(Array.isArray) ? "matrix" : "primitive";
    } else if (type === "Graph") {
      kind = "graph";
    } else if (type === "Object" && value && typeof value === "object") {
      if ("next" in value) kind = "linkedList";
      else if ("left" in value || "right" in value) kind = "binaryTree";
      else kind = "hashMap";
    }

    this.heap.set(address, {
      id: address,
      type,
      data: JSON.stringify(value),
      isOrphaned: false,
      address,
      referencedBy: [],
      structureKind: kind,
    });

    return address;
  }

  updateHeap(address: string, value: any) {
    const obj = this.heap.get(address);
    if (obj) {
      obj.data = JSON.stringify(value);
      if (Array.isArray(value) && value.some(Array.isArray)) {
        obj.structureKind = "matrix";
      }
    }
  }

  private readHeap(ref: any): any {
    if (ref && typeof ref === "object" && ref.__address) {
      const heapObj = this.heap.get(ref.__address);
      if (!heapObj) return undefined;
      try {
        return JSON.parse(heapObj.data);
      } catch {
        return undefined;
      }
    }
    return ref;
  }

  private wrapValue(val: any): any {
    if (Array.isArray(val)) return { __address: this.allocateHeap(val, "Array") };
    if (val && typeof val === "object" && !val.__address && !val.__isFunction) {
      return { __address: this.allocateHeap(val, "Object") };
    }
    return val;
  }

  private invokeCallable(callee: any, args: any[], line: number): any {
    if (!callee || !callee.__isFunction) return undefined;

    const funcNode = callee.node;
    const funcName = funcNode.id ? funcNode.id.name : "arrow";

    if (this.callNamesSeen.has(funcName) && funcName !== "arrow") {
      this.counters.recursiveCalls++;
    }
    this.callNamesSeen.add(funcName);

    const callEnv = new Environment(callee.env);
    (funcNode.params || []).forEach((param: any, i: number) => {
      if (param.type === "Identifier") {
        callEnv.set(param.name, args[i], true);
      } else if (param.type === "AssignmentPattern" && param.left?.type === "Identifier") {
        const val = args[i] !== undefined ? args[i] : this.evaluate(param.right, callEnv);
        callEnv.set(param.left.name, val, true);
      }
    });

    const frameId = `frame_${this.frameCounter++}`;
    const parentId = this.stack.length > 0 ? this.stack[this.stack.length - 1].id : null;
    this.stack.push({ id: frameId, name: funcName, env: callEnv, blockEnvs: [], parentCallId: parentId });

    this.snapshot(line, `Called ${funcName}`);

    const res = this.evaluate(funcNode.body, callEnv);
    const finalReturn = res && typeof res === "object" && res.__isReturn ? res.value : res;

    this.stack[this.stack.length - 1].returnValue = this.formatConsoleArg(finalReturn);
    this.snapshot(line, `Returned from ${funcName}`);

    this.stack.pop();
    this.callNamesSeen.delete(funcName);
    return finalReturn;
  }

  evaluate(node: any, env: Environment): any {
    if (!node) return undefined;

    switch (node.type) {
      case "Program": {
        let result;
        for (const stmt of node.body) {
          result = this.evaluate(stmt, env);
          if (result && typeof result === "object" && result.__isReturn) return result;
        }
        return result;
      }
      case "BlockStatement": {
        const blockEnv = new Environment(env);
        return this.withBlockEnv(blockEnv, () => {
          let result;
          for (const stmt of node.body) {
            result = this.evaluate(stmt, blockEnv);
            if (result && typeof result === "object" && (result.__isReturn || result.__isBreak || result.__isContinue)) {
              return result;
            }
          }
          return result;
        });
      }
      case "VariableDeclaration": {
        for (const decl of node.declarations) {
          const val = decl.init ? this.evaluate(decl.init, env) : undefined;
          env.set(decl.id.name, val, true);

          let msg = `Initialized ${decl.id.name}`;
          if (decl.init && decl.init.type === "MemberExpression" && decl.init.computed) {
            const prop = this.evaluate(decl.init.property, env);
            msg = `Read array[${prop}] into ${decl.id.name}`;
          }
          this.snapshot(node.loc?.start?.line || 0, msg);
        }
        return;
      }
      case "FunctionDeclaration": {
        env.set(node.id.name, { __isFunction: true, node, env }, true);
        return;
      }
      case "ArrowFunctionExpression":
      case "FunctionExpression": {
        return { __isFunction: true, node, env };
      }
      case "ExpressionStatement": {
        const val = this.evaluate(node.expression, env);
        if (node.expression.type !== "CallExpression" && node.expression.type !== "AssignmentExpression") {
          this.snapshot(node.loc?.start?.line || 0, "Evaluated expression");
        }
        return val;
      }
      case "AssignmentExpression": {
        const right = this.evaluate(node.right, env);
        let msg = "Assignment completed";

        if (node.left.type === "Identifier") {
          const current = env.get(node.left.name);
          const nextVal = this.applyCompoundOp(node.operator, current, right);
          env.set(node.left.name, nextVal);
          msg = node.operator === "="
            ? `Assigned ${this.formatConsoleArg(nextVal)} to ${node.left.name}`
            : `Updated ${node.left.name} (${node.operator} ${this.formatConsoleArg(right)}) → ${this.formatConsoleArg(nextVal)}`;
        } else if (node.left.type === "MemberExpression") {
          const obj = this.evaluate(node.left.object, env);
          const prop = node.left.computed ? this.evaluate(node.left.property, env) : node.left.property.name;
          msg = node.left.computed ? `Writing to array[${prop}]` : `Assigned property ${prop}`;

          if (obj && obj.__address) {
            const heapObj = this.heap.get(obj.__address);
            if (heapObj) {
              const realObj = JSON.parse(heapObj.data);
              realObj[prop] = this.applyCompoundOp(node.operator, realObj[prop], right);
              this.updateHeap(obj.__address, realObj);
            }
          } else if (obj) {
            obj[prop] = this.applyCompoundOp(node.operator, obj[prop], right);
          }
          this.counters.arrayAccesses++;
        }
        this.snapshot(node.loc?.start?.line || 0, msg);
        return right;
      }
      case "UnaryExpression": {
        if (node.operator === "typeof") {
          const val = this.evaluate(node.argument, env);
          if (val && typeof val === "object" && val.__isFunction) return "function";
          return typeof val;
        }
        const arg = this.evaluate(node.argument, env);
        switch (node.operator) {
          case "!": return !this.isTruthy(arg);
          case "-": return -arg;
          case "+": return +arg;
          case "void": return undefined;
          default: return undefined;
        }
      }
      case "LogicalExpression": {
        const left = this.evaluate(node.left, env);
        if (node.operator === "&&") return this.isTruthy(left) ? this.evaluate(node.right, env) : left;
        if (node.operator === "||") return this.isTruthy(left) ? left : this.evaluate(node.right, env);
        if (node.operator === "??") return left !== null && left !== undefined ? left : this.evaluate(node.right, env);
        return undefined;
      }
      case "ConditionalExpression": {
        return this.isTruthy(this.evaluate(node.test, env))
          ? this.evaluate(node.consequent, env)
          : this.evaluate(node.alternate, env);
      }
      case "BinaryExpression": {
        const left = this.evaluate(node.left, env);
        const right = this.evaluate(node.right, env);

        let msg = "Evaluated condition";
        if (["<", ">", "==", "===", "!=", "!==", "<=", ">="].includes(node.operator)) {
          this.counters.comparisons++;
          let leftIdx, rightIdx;
          if (node.left.type === "MemberExpression" && node.left.computed) leftIdx = this.evaluate(node.left.property, env);
          if (node.right.type === "MemberExpression" && node.right.computed) rightIdx = this.evaluate(node.right.property, env);

          if (leftIdx !== undefined && rightIdx !== undefined) {
            msg = `Comparing array[${leftIdx}] and array[${rightIdx}]`;
          } else if (leftIdx !== undefined) {
            msg = `Comparing array[${leftIdx}]`;
          } else if (rightIdx !== undefined) {
            msg = `Comparing array[${rightIdx}]`;
          } else {
            msg = `Checking condition with '${node.operator}'`;
          }
          this.snapshot(node.loc?.start?.line || 0, msg);
        }

        switch (node.operator) {
          case "+": return left + right;
          case "-": return left - right;
          case "*": return left * right;
          case "/": return left / right;
          case "%": return left % right;
          case "**": return left ** right;
          case "<": return left < right;
          case ">": return left > right;
          case "<=": return left <= right;
          case ">=": return left >= right;
          case "===": return left === right;
          case "==": return left == right;
          case "!==": return left !== right;
          case "!=": return left != right;
          default: return undefined;
        }
      }
      case "TemplateLiteral": {
        let out = "";
        for (let i = 0; i < node.quasis.length; i++) {
          out += node.quasis[i].value.cooked ?? node.quasis[i].value.raw ?? "";
          if (i < node.expressions.length) {
            out += this.formatConsoleArg(this.evaluate(node.expressions[i], env));
          }
        }
        return out;
      }
      case "Identifier": {
        return env.get(node.name);
      }
      case "Literal": {
        return node.value;
      }
      case "ArrayExpression": {
        const arr = node.elements.map((el: any) => {
          const val = this.evaluate(el, env);
          return val && val.__address ? this.readHeap(val) : val;
        });
        return { __address: this.allocateHeap(arr, "Array") };
      }
      case "ObjectExpression": {
        const obj: Record<string, any> = {};
        for (const prop of node.properties) {
          const key = prop.key.name ?? prop.key.value;
          const val = this.evaluate(prop.value, env);
          obj[key] = val && val.__address ? this.readHeap(val) : val;
        }
        return { __address: this.allocateHeap(obj, "Object") };
      }
      case "MemberExpression": {
        const obj = this.evaluate(node.object, env);
        const prop = node.computed ? this.evaluate(node.property, env) : node.property.name;
        if (node.computed) this.counters.arrayAccesses++;

        if (obj && obj.__address) {
          const realObj = this.readHeap(obj);
          if (realObj === undefined || realObj === null) return undefined;
          const val = realObj[prop];
          return typeof val === "object" && val !== null ? this.wrapValue(val) : val;
        }
        if (typeof obj === "string" && prop === "length") return obj.length;
        if (obj && typeof obj === "object" && obj[prop] !== undefined) {
          return obj[prop];
        }
        return undefined;
      }
      case "CallExpression": {
        const line = node.loc?.start?.line || 0;

        // console.log / warn / error / info
        if (
          node.callee.type === "MemberExpression" &&
          node.callee.object?.type === "Identifier" &&
          node.callee.object.name === "console" &&
          ["log", "warn", "error", "info"].includes(node.callee.property?.name)
        ) {
          const logArgs = node.arguments.map((arg: any) => this.evaluate(arg, env));
          const formatted = logArgs.map((a: any) => this.formatConsoleArg(a)).join(" ");
          this.pendingConsole.push(formatted);
          this.snapshot(line, `Printed: ${formatted}`);
          return undefined;
        }

        // Math.* helpers
        if (
          node.callee.type === "MemberExpression" &&
          node.callee.object?.type === "Identifier" &&
          node.callee.object.name === "Math"
        ) {
          const fnName = node.callee.property?.name;
          const args = node.arguments.map((arg: any) => this.evaluate(arg, env));
          const mathFn = (Math as Record<string, any>)[fnName];
          if (typeof mathFn === "function") return mathFn(...args);
          return undefined;
        }

        // Object.keys / Object.values
        if (
          node.callee.type === "MemberExpression" &&
          node.callee.object?.type === "Identifier" &&
          node.callee.object.name === "Object"
        ) {
          const fnName = node.callee.property?.name;
          const target = this.readHeap(this.evaluate(node.arguments[0], env));
          if (target && typeof target === "object") {
            if (fnName === "keys") return this.wrapValue(Object.keys(target));
            if (fnName === "values") return this.wrapValue(Object.values(target));
          }
          return undefined;
        }

        // Array methods on heap arrays
        if (node.callee.type === "MemberExpression" && !node.callee.computed) {
          const method = node.callee.property?.name;
          const arrRef = this.evaluate(node.callee.object, env);
          if (arrRef && arrRef.__address) {
            const realArr = this.readHeap(arrRef);
            if (Array.isArray(realArr)) {
              const args = node.arguments.map((arg: any) => this.evaluate(arg, env));
              if (method === "push") {
                realArr.push(args[0] && args[0].__address ? this.readHeap(args[0]) : args[0]);
                this.updateHeap(arrRef.__address, realArr);
                this.counters.arrayAccesses++;
                this.snapshot(line, `Pushed ${this.formatConsoleArg(args[0])} to array`);
                return realArr.length;
              }
              if (method === "pop") {
                const popped = realArr.pop();
                this.updateHeap(arrRef.__address, realArr);
                this.counters.arrayAccesses++;
                this.snapshot(line, `Popped ${this.formatConsoleArg(popped)} from array`);
                return popped;
              }
              if (method === "shift") {
                const shifted = realArr.shift();
                this.updateHeap(arrRef.__address, realArr);
                this.counters.arrayAccesses++;
                this.snapshot(line, `Shifted ${this.formatConsoleArg(shifted)} from array`);
                return shifted;
              }
              if (method === "unshift") {
                realArr.unshift(args[0] && args[0].__address ? this.readHeap(args[0]) : args[0]);
                this.updateHeap(arrRef.__address, realArr);
                this.counters.arrayAccesses++;
                this.snapshot(line, `Unshifted ${this.formatConsoleArg(args[0])} to array`);
                return realArr.length;
              }
              if (method === "map" && args[0]?.__isFunction) {
                const mapped = realArr.map((item, idx) => this.invokeCallable(args[0], [this.wrapValue(item), idx], line));
                return this.wrapValue(mapped.map((v) => (v && v.__address ? this.readHeap(v) : v)));
              }
              if (method === "filter" && args[0]?.__isFunction) {
                const filtered = realArr.filter((item, idx) => this.isTruthy(this.invokeCallable(args[0], [this.wrapValue(item), idx], line)));
                return this.wrapValue(filtered);
              }
              if (method === "forEach" && args[0]?.__isFunction) {
                realArr.forEach((item, idx) => this.invokeCallable(args[0], [this.wrapValue(item), idx], line));
                return undefined;
              }
              if (method === "reduce" && args[0]?.__isFunction) {
                let acc = args.length > 1 ? args[1] : realArr[0];
                const startIdx = args.length > 1 ? 0 : 1;
                for (let idx = startIdx; idx < realArr.length; idx++) {
                  acc = this.invokeCallable(args[0], [acc, this.wrapValue(realArr[idx]), idx], line);
                }
                return acc;
              }
              if (method === "slice") return this.wrapValue(realArr.slice(args[0], args[1]));
              if (method === "includes") return realArr.includes(args[0]);
              if (method === "indexOf") return realArr.indexOf(args[0]);
              if (method === "join") return realArr.join(args[0] ?? ",");
              if (method === "reverse") {
                realArr.reverse();
                this.updateHeap(arrRef.__address, realArr);
                this.snapshot(line, "Reversed array");
                return arrRef;
              }
            }
          }
        }

        const callee = this.evaluate(node.callee, env);
        const args = node.arguments.map((arg: any) => this.evaluate(arg, env));
        if (callee && callee.__isFunction) {
          return this.invokeCallable(callee, args, line);
        }
        return undefined;
      }
      case "ReturnStatement": {
        const val = node.argument ? this.evaluate(node.argument, env) : undefined;
        return { __isReturn: true, value: val };
      }
      case "BreakStatement":
        return { __isBreak: true };
      case "ContinueStatement":
        return { __isContinue: true };
      case "IfStatement": {
        const test = this.evaluate(node.test, env);
        if (this.isTruthy(test)) return this.evaluate(node.consequent, env);
        if (node.alternate) return this.evaluate(node.alternate, env);
        return undefined;
      }
      case "WhileStatement": {
        let result;
        while (this.isTruthy(this.evaluate(node.test, env))) {
          result = this.evaluate(node.body, env);
          if (result && typeof result === "object") {
            if (result.__isReturn) return result;
            if (result.__isBreak) break;
          }
        }
        return result;
      }
      case "ForStatement": {
        const forEnv = new Environment(env);
        return this.withBlockEnv(forEnv, () => {
          if (node.init) this.evaluate(node.init, forEnv);
          let result;
          while (!node.test || this.isTruthy(this.evaluate(node.test, forEnv))) {
            result = this.evaluate(node.body, forEnv);
            if (result && typeof result === "object") {
              if (result.__isReturn) return result;
              if (result.__isBreak) break;
            }
            if (node.update) this.evaluate(node.update, forEnv);
          }
          return result;
        });
      }
      case "ForOfStatement": {
        const iterable = this.readHeap(this.evaluate(node.right, env));
        if (!Array.isArray(iterable) && typeof iterable !== "string") return undefined;

        const loopEnv = new Environment(env);
        const varName =
          node.left.type === "VariableDeclaration"
            ? node.left.declarations[0]?.id?.name
            : node.left.name;

        return this.withBlockEnv(loopEnv, () => {
          let result;
          for (const item of iterable) {
            if (varName) loopEnv.set(varName, this.wrapValue(item), true);
            this.snapshot(node.loc?.start?.line || 0, `Loop item ${varName} = ${this.formatConsoleArg(item)}`);
            result = this.evaluate(node.body, loopEnv);
            if (result && typeof result === "object") {
              if (result.__isReturn) return result;
              if (result.__isBreak) break;
            }
          }
          return result;
        });
      }
      case "UpdateExpression": {
        const arg = this.evaluate(node.argument, env);
        const val = node.operator === "++" ? arg + 1 : arg - 1;
        if (node.argument.type === "Identifier") {
          env.set(node.argument.name, val);
        }
        return node.prefix ? val : arg;
      }
      default:
        return undefined;
    }
  }

  snapshot(line: number, msg: string) {
    if (line === 0) return;

    if (this.steps.length >= MAX_STEPS) {
      throw new Error(`Execution limit exceeded (${MAX_STEPS} steps). Possible infinite loop.`);
    }

    // Garbage collection check (Orphan detection across frame + active block envs)
    const reachableAddrs = new Set<string>();
    for (const frame of this.stack) {
      const envs = [frame.env, ...frame.blockEnvs];
      for (const e of envs) {
        for (const val of Object.values(e.vars)) {
          if (val && typeof val === "object" && (val as any).__address) {
            reachableAddrs.add((val as any).__address);
          }
        }
      }
    }

    let added = true;
    while (added) {
      added = false;
      for (const [addr, obj] of Array.from(this.heap.entries())) {
        if (reachableAddrs.has(addr)) {
          let parsed;
          try { parsed = JSON.parse(obj.data); } catch { parsed = obj.data; }

          const findRefs = (val: any) => {
            if (val && typeof val === "object" && val.__address) {
              if (!reachableAddrs.has(val.__address)) {
                reachableAddrs.add(val.__address);
                added = true;
              }
            } else if (Array.isArray(val)) {
              for (const item of val) findRefs(item);
            } else if (val && typeof val === "object") {
              for (const k in val) findRefs(val[k]);
            }
          };

          findRefs(parsed);
        }
      }
    }

    for (const [addr, obj] of Array.from(this.heap.entries())) {
      if (!reachableAddrs.has(addr)) {
        if (obj.isOrphaned) {
          this.heap.delete(addr);
        } else {
          obj.isOrphaned = true;
        }
      } else {
        obj.isOrphaned = false;
      }
    }

    this.steps.push({
      step: this.steps.length + 1,
      line,
      explanation: {
        en: msg,
        hi: "निष्पादन कदम",
      },
      stack: this.stack.map((fr) => {
        const frameVariables: Variable[] = [];
        const seenNames = new Set<string>();
        const envs = [fr.env, ...fr.blockEnvs];
        for (const e of envs) {
          for (const [key, val] of Object.entries(e.vars)) {
            if (val && typeof val === "object" && (val as any).__isFunction) continue;
            if (seenNames.has(key)) {
              const existingIdx = frameVariables.findIndex((v) => v.name === key);
              if (existingIdx !== -1) frameVariables.splice(existingIdx, 1);
            }
            seenNames.add(key);

            if (val && typeof val === "object" && (val as any).__address) {
              frameVariables.push({
                name: key,
                type: "object",
                value: (val as any).__address,
                isReference: true,
                address: (val as any).__address,
              });
            } else {
              frameVariables.push({
                name: key,
                type: typeof val,
                value: String(val),
                isReference: false,
              });
            }
          }
        }
        return {
          id: fr.id,
          name: fr.name,
          variables: frameVariables,
          parentCallId: fr.parentCallId || undefined,
          returnValue: fr.returnValue,
        };
      }),
      heap: Array.from(this.heap.values()).map((h) => ({ ...h })),
      systemLog: "",
      consoleOutput: this.pendingConsole.length > 0 ? this.pendingConsole.splice(0).join("\n") : undefined,
      counters: { ...this.counters },
    });
  }

  run(code: string): ExecutionStep[] {
    const ast = acorn.parse(code, { locations: true, ecmaVersion: 2020 });
    const globalEnv = new Environment();
    const globalId = `frame_${this.frameCounter++}`;
    this.stack.push({ id: globalId, name: "Global", env: globalEnv, blockEnvs: [], parentCallId: null });
    this.evaluate(ast, globalEnv);
    return this.steps;
  }
}

export function runJsInterpreter(code: string): ExecutionStep[] {
  const interpreter = new Interpreter();
  return interpreter.run(code);
}

// Only attach Web Worker listener inside a worker context (safe for unit tests in Node)
if (typeof self !== "undefined" && typeof (self as any).postMessage === "function" && typeof window === "undefined") {
  self.addEventListener("message", (e: MessageEvent<WorkerRequest>) => {
    const { code, requestId } = e.data;
    try {
      const steps = runJsInterpreter(code);
      self.postMessage({ requestId, ok: true, steps, error: null });
    } catch (err: any) {
      self.postMessage({
        requestId,
        ok: false,
        steps: [],
        error: err?.message ?? "JS Execution Error",
      });
    }
  });
}
