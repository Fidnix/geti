import jsep, { type Expression } from "jsep";
import type { EvalContext, Primitive } from "../types/render";

jsep.addBinaryOp("??", 1);
for (const op of ["|", "^", "&", "<<", ">>", ">>>"]) {
  jsep.removeBinaryOp(op);
}
jsep.removeUnaryOp("~");

const ALLOWED_UNARY = new Set(["!", "-", "+"]);
const ALLOWED_BINARY = new Set([
  "+",
  "-",
  "*",
  "/",
  "%",
  "==",
  "!=",
  "===",
  "!==",
  "<",
  "<=",
  ">",
  ">=",
  "&&",
  "||",
  "??",
]);

export type TemplateSegment =
  | { kind: "text"; value: string }
  | { kind: "expr"; raw: string; ast: Expression };

export interface CompiledTemplateString {
  segments: TemplateSegment[];
  variables: Set<string>;
}

const MUSTACHE_RE = /\{\{([\s\S]*?)\}\}/g;

export function compileExpression(raw: string): {
  ast: Expression;
  variables: Set<string>;
} {
  const trimmed = raw.trim();
  if (!trimmed) throw new Error("Expresión vacía dentro de {{ }}.");
  if (trimmed.length > 256) {
    throw new Error("Expresión demasiado larga (máx. 256 caracteres).");
  }
  const ast = jsep(trimmed);
  const variables = new Set<string>();
  validateAst(ast, variables, 0);
  return { ast, variables };
}

export function compileTemplateString(input: string): CompiledTemplateString {
  const segments: TemplateSegment[] = [];
  const variables = new Set<string>();
  let lastIndex = 0;

  for (const match of input.matchAll(MUSTACHE_RE)) {
    const idx = match.index ?? 0;
    if (idx > lastIndex) {
      segments.push({ kind: "text", value: input.slice(lastIndex, idx) });
    }
    const rawExpr = match[1];
    const compiled = compileExpression(rawExpr);
    compiled.variables.forEach((v) => variables.add(v));
    segments.push({ kind: "expr", raw: rawExpr.trim(), ast: compiled.ast });
    lastIndex = idx + match[0].length;
  }

  if (lastIndex < input.length) {
    segments.push({ kind: "text", value: input.slice(lastIndex) });
  }

  return { segments, variables };
}

export function evalTemplateString(
  compiled: CompiledTemplateString,
  ctx: EvalContext,
): string {
  let out = "";
  for (const seg of compiled.segments) {
    if (seg.kind === "text") {
      out += seg.value;
    } else {
      const val = evaluateAst(seg.ast, ctx);
      out += val === null || val === undefined ? "" : String(val);
    }
  }
  return out;
}

function validateAst(node: Expression, vars: Set<string>, depth: number): void {
  if (depth > 12)
    throw new Error("Expresión demasiado anidada (máx. 12 niveles).");

  switch (node.type) {
    case "Literal":
      return;
    case "Identifier":
      vars.add((node as jsep.Identifier).name);
      return;
    case "UnaryExpression": {
      const u = node as jsep.UnaryExpression;
      if (!ALLOWED_UNARY.has(u.operator)) {
        throw new Error(`Operador unario no permitido: "${u.operator}".`);
      }
      validateAst(u.argument, vars, depth + 1);
      return;
    }
    case "BinaryExpression":
    case "LogicalExpression": {
      const b = node as jsep.BinaryExpression;
      if (!ALLOWED_BINARY.has(b.operator)) {
        throw new Error(`Operador no permitido: "${b.operator}".`);
      }
      validateAst(b.left, vars, depth + 1);
      validateAst(b.right, vars, depth + 1);
      return;
    }
    case "ConditionalExpression": {
      const c = node as jsep.ConditionalExpression;
      validateAst(c.test, vars, depth + 1);
      validateAst(c.consequent, vars, depth + 1);
      validateAst(c.alternate, vars, depth + 1);
      return;
    }
    default:
      throw new Error(`Sintaxis no permitida en plantilla: ${node.type}.`);
  }
}

export function evaluateAst(node: Expression, ctx: EvalContext): Primitive {
  switch (node.type) {
    case "Literal":
      return (node as jsep.Literal).value as Primitive;

    case "Identifier": {
      const name = (node as jsep.Identifier).name;
      if (!Object.prototype.hasOwnProperty.call(ctx, name)) {
        throw new Error(`Parámetro no declarado: "${name}".`);
      }
      return ctx[name];
    }

    case "UnaryExpression": {
      const u = node as jsep.UnaryExpression;
      const v = evaluateAst(u.argument, ctx);
      if (u.operator === "!") return !v;
      if (typeof v !== "number") {
        throw new Error(
          `El operador "${u.operator}" requiere un valor numérico.`,
        );
      }
      return u.operator === "-" ? -v : +v;
    }

    case "ConditionalExpression": {
      const c = node as jsep.ConditionalExpression;
      return evaluateAst(c.test, ctx)
        ? evaluateAst(c.consequent, ctx)
        : evaluateAst(c.alternate, ctx);
    }

    case "BinaryExpression":
    case "LogicalExpression": {
      const b = node as jsep.BinaryExpression;
      if (b.operator === "&&") {
        const l = evaluateAst(b.left, ctx);
        return l ? evaluateAst(b.right, ctx) : l;
      }
      if (b.operator === "||") {
        const l = evaluateAst(b.left, ctx);
        return l ? l : evaluateAst(b.right, ctx);
      }
      if (b.operator === "??") {
        const l = evaluateAst(b.left, ctx);
        return l !== null && l !== undefined ? l : evaluateAst(b.right, ctx);
      }

      const l = evaluateAst(b.left, ctx);
      const r = evaluateAst(b.right, ctx);

      if (b.operator === "+") {
        if (typeof l === "number" && typeof r === "number") return l + r;
        if (typeof l === "string" || typeof r === "string")
          return `${l ?? ""}${r ?? ""}`;
        throw new Error(
          `Operador "+" incompatible con ${typeof l} y ${typeof r}.`,
        );
      }

      if (
        b.operator === "-" ||
        b.operator === "*" ||
        b.operator === "/" ||
        b.operator === "%"
      ) {
        if (typeof l !== "number" || typeof r !== "number") {
          throw new Error(
            `El operador "${b.operator}" requiere operandos numéricos.`,
          );
        }
        const res =
          b.operator === "-"
            ? l - r
            : b.operator === "*"
              ? l * r
              : b.operator === "/"
                ? l / r
                : l % r;
        if (!Number.isFinite(res)) {
          throw new Error(
            "Resultado numérico inválido (división por cero o NaN).",
          );
        }
        return res;
      }

      switch (b.operator) {
        case "==":
          return l == r;
        case "!=":
          return l != r;
        case "===":
          return l === r;
        case "!==":
          return l !== r;
        case "<":
          return (l as number | string) < (r as number | string);
        case "<=":
          return (l as number | string) <= (r as number | string);
        case ">":
          return (l as number | string) > (r as number | string);
        case ">=":
          return (l as number | string) >= (r as number | string);
      }
    }
  }
  throw new Error("Nodo AST no evaluable.");
}
