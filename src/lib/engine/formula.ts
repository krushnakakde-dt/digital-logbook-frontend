/**
 * Formulas: a small, safe subset. Same rules as backend/internal/engine/formula.go.
 *   numbers, field keys, + - * /, unary minus, ( )
 *   duration(from, to), round(x, n), min(a, b, ...), max(a, b, ...), abs(x)
 * If any value a formula needs is empty, the result is empty (null).
 */
import { durationHours, round6, toNumber } from "./values";

type Node =
  | { k: "num"; v: number }
  | { k: "id"; name: string }
  | { k: "neg"; arg: Node; sign: "-" | "+" }
  | { k: "bin"; op: "+" | "-" | "*" | "/"; l: Node; r: Node }
  | { k: "call"; name: string; args: Node[] };

const FUNCS: Record<string, number> = { duration: 2, round: 2, min: -1, max: -1, abs: 1 };

type Tok = { t: "num" | "id" | "op"; v: string };

function tokenize(src: string): Tok[] {
  const out: Tok[] = [];
  let i = 0;
  while (i < src.length) {
    const c = src[i]!;
    if (/\s/.test(c)) { i++; continue; }
    const num = /^(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?/.exec(src.slice(i));
    if (num) { out.push({ t: "num", v: num[0] }); i += num[0].length; continue; }
    const id = /^[A-Za-z_][A-Za-z0-9_]*/.exec(src.slice(i));
    if (id) { out.push({ t: "id", v: id[0] }); i += id[0].length; continue; }
    if ("+-*/(),".includes(c)) { out.push({ t: "op", v: c }); i++; continue; }
    throw new Error(`cannot read the formula at "${src.slice(i, i + 8)}"`);
  }
  return out;
}

class Parser {
  private i = 0;
  constructor(private toks: Tok[]) {}
  private peek() { return this.toks[this.i]; }
  private next() { return this.toks[this.i++]; }
  private expect(v: string) {
    const t = this.next();
    if (!t || t.v !== v) throw new Error(`expected "${v}"`);
  }
  parse(): Node {
    if (this.toks.length === 0) throw new Error("the formula is empty");
    const n = this.expr();
    if (this.i < this.toks.length) throw new Error(`unexpected "${this.peek()!.v}"`);
    return n;
  }
  private expr(): Node {
    let l = this.term();
    for (let t = this.peek(); t && t.t === "op" && (t.v === "+" || t.v === "-"); t = this.peek()) {
      this.next();
      l = { k: "bin", op: t.v as "+" | "-", l, r: this.term() };
    }
    return l;
  }
  private term(): Node {
    let l = this.unary();
    for (let t = this.peek(); t && t.t === "op" && (t.v === "*" || t.v === "/"); t = this.peek()) {
      this.next();
      l = { k: "bin", op: t.v as "*" | "/", l, r: this.unary() };
    }
    return l;
  }
  private unary(): Node {
    const t = this.peek();
    if (t && t.t === "op" && (t.v === "-" || t.v === "+")) {
      this.next();
      return { k: "neg", sign: t.v as "-" | "+", arg: this.unary() };
    }
    return this.atom();
  }
  private atom(): Node {
    const t = this.next();
    if (!t) throw new Error("the formula ends too early");
    if (t.t === "num") return { k: "num", v: Number(t.v) };
    if (t.t === "id") {
      if (this.peek()?.v === "(") {
        this.next();
        const args: Node[] = [];
        if (this.peek()?.v !== ")") {
          args.push(this.expr());
          while (this.peek()?.v === ",") { this.next(); args.push(this.expr()); }
        }
        this.expect(")");
        const want = FUNCS[t.v];
        if (want === undefined) throw new Error(`unknown function "${t.v}"; use duration, round, min, max or abs`);
        if (want >= 0 && args.length !== want) throw new Error(`${t.v} needs ${want} values`);
        if (want < 0 && args.length < 1) throw new Error(`${t.v} needs at least 1 value`);
        return { k: "call", name: t.v, args };
      }
      return { k: "id", name: t.v };
    }
    if (t.v === "(") {
      const n = this.expr();
      this.expect(")");
      return n;
    }
    throw new Error(`unexpected "${t.v}"`);
  }
}

export type Formula = { root: Node; refs: string[] };

/** Parses a formula. Throws an Error with a plain message when it is not allowed. */
export function parseFormula(src: string): Formula {
  const root = new Parser(tokenize(src)).parse();
  const refs = new Set<string>();
  const walk = (n: Node) => {
    if (n.k === "id") refs.add(n.name);
    else if (n.k === "neg") walk(n.arg);
    else if (n.k === "bin") { walk(n.l); walk(n.r); }
    else if (n.k === "call") n.args.forEach(walk);
  };
  walk(root);
  return { root, refs: [...refs].sort() };
}

function evalNode(n: Node, env: Record<string, unknown>): number | null {
  switch (n.k) {
    case "num": return n.v;
    case "id": return toNumber(env[n.name]);
    case "neg": {
      const v = evalNode(n.arg, env);
      return v === null ? null : n.sign === "-" ? -v : v;
    }
    case "bin": {
      const a = evalNode(n.l, env);
      const b = evalNode(n.r, env);
      if (a === null || b === null) return null;
      if (n.op === "+") return a + b;
      if (n.op === "-") return a - b;
      if (n.op === "*") return a * b;
      return b === 0 ? null : a / b;
    }
    case "call": {
      if (n.name === "duration") {
        const [a, b] = n.args;
        if (a?.k !== "id" || b?.k !== "id") return null;
        return durationHours(env[a.name], env[b.name]);
      }
      const vals: number[] = [];
      for (const a of n.args) {
        const v = evalNode(a, env);
        if (v === null) return null;
        vals.push(v);
      }
      if (n.name === "round") {
        const p = Math.pow(10, Math.round(vals[1]!));
        return (Math.sign(vals[0]!) * Math.round(Math.abs(vals[0]!) * p)) / p;
      }
      if (n.name === "abs") return Math.abs(vals[0]!);
      if (n.name === "min") return Math.min(...vals);
      if (n.name === "max") return Math.max(...vals);
      return null;
    }
  }
}

/** Runs a formula. Returns null when the result is empty. */
export function evalFormula(f: Formula, env: Record<string, unknown>): number | null {
  const v = evalNode(f.root, env);
  if (v === null || !Number.isFinite(v)) return null;
  return round6(v);
}
