import type { DesignParameter } from "../types/design";
import type {
  BatchRowError,
  Diagnostic,
  EvalContext,
  Primitive,
} from "../types/render";
import { materializeSatoriTree, type CompiledTemplate } from "./parser";

export function buildPlaceholderContext(
  params: DesignParameter[],
): EvalContext {
  const ctx: EvalContext = {};
  for (const p of params) {
    if (p.tipo === "string") {
      ctx[p.nombre] = p.placeholder;
    } else if (p.tipo === "number") {
      const n = Number(p.placeholder.trim());
      if (p.placeholder.trim() === "" || !Number.isFinite(n)) {
        throw new Error(
          `El placeholder de "${p.nombre}" no es un número válido.`,
        );
      }
      ctx[p.nombre] = n;
    } else {
      const b = p.placeholder.trim();
      if (b !== "true" && b !== "false") {
        throw new Error(
          `El placeholder de "${p.nombre}" debe ser "true" o "false".`,
        );
      }
      ctx[p.nombre] = b === "true";
    }
  }
  return ctx;
}

export function collectTemplateParamDiagnostics(
  compiled: CompiledTemplate,
  params: DesignParameter[],
): Diagnostic[] {
  const diagnostics: Diagnostic[] = [...compiled.compileWarnings];
  const declared = new Set(params.map((p) => p.nombre));

  for (const used of compiled.referencedVariables) {
    if (!declared.has(used)) {
      diagnostics.push({
        level: "error",
        source: `{{ ${used} }}`,
        message: `La variable "${used}" se usa en el HTML pero no está definida en Parámetros.`,
      });
    }
  }

  for (const p of params) {
    if (!compiled.referencedVariables.has(p.nombre)) {
      diagnostics.push({
        level: "warning",
        source: p.nombre,
        message: `El parámetro "${p.nombre}" está definido pero no se usa en la plantilla.`,
      });
    }
  }

  return diagnostics;
}

function summarizeRow(row: unknown): string {
  try {
    const raw = JSON.stringify(row);
    return raw.length > 90 ? `${raw.slice(0, 87)}...` : raw;
  } catch {
    return String(row);
  }
}

function validatePrimitiveType(
  val: unknown,
  tipo: DesignParameter["tipo"],
): val is Primitive {
  if (tipo === "string") return typeof val === "string";
  if (tipo === "number") return typeof val === "number" && Number.isFinite(val);
  if (tipo === "boolean") return typeof val === "boolean";
  return false;
}

export function validateBatchRows(
  rows: unknown[],
  params: DesignParameter[],
  compiled: CompiledTemplate,
): { contexts: EvalContext[]; errors: BatchRowError[] } {
  const contexts: EvalContext[] = [];
  const errors: BatchRowError[] = [];

  for (let i = 0; i < rows.length; i++) {
    const rowNum = i + 1;
    const raw = rows[i];
    const rowSummary = summarizeRow(raw);

    if (raw === null || typeof raw !== "object" || Array.isArray(raw)) {
      errors.push({
        row: rowNum,
        source: "estructura",
        message: "Cada elemento del JSON debe ser un objeto plano.",
        rowSummary,
      });
      continue;
    }

    const obj = raw as Record<string, unknown>;
    const ctx: EvalContext = {};
    let rowHasSchemaError = false;

    for (const param of params) {
      const val = obj[param.nombre];
      if (val === undefined || val === null) {
        if (param.requerido) {
          errors.push({
            row: rowNum,
            source: param.nombre,
            message: `Falta el campo obligatorio "${param.nombre}" (tipo ${param.tipo}).`,
            rowSummary,
          });
          rowHasSchemaError = true;
        } else {
          ctx[param.nombre] = null;
        }
        continue;
      }

      if (!validatePrimitiveType(val, param.tipo)) {
        const actual = Array.isArray(val) ? "array" : typeof val;
        errors.push({
          row: rowNum,
          source: param.nombre,
          message: `Tipo inválido para "${param.nombre}": se esperaba ${param.tipo}, se recibió ${actual}.`,
          rowSummary,
        });
        rowHasSchemaError = true;
        continue;
      }

      ctx[param.nombre] = val;
    }

    if (rowHasSchemaError) continue;

    // Validación en seco de expresiones jsep, estilos dinámicos, <img> y límites de <qrcode>
    try {
      materializeSatoriTree(compiled, ctx);
      contexts.push(ctx);
    } catch (err) {
      errors.push({
        row: rowNum,
        source: "plantilla",
        message: err instanceof Error ? err.message : String(err),
        rowSummary,
      });
    }
  }

  return { contexts, errors };
}
