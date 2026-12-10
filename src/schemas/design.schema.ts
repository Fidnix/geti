import { toTypedSchema } from "@vee-validate/zod";
import { z } from "zod";
import { computeImposition } from "../engine/imposition";

const IDENTIFIER_RE = /^[a-zA-Z_][a-zA-Z0-9_]*$/;

export const parameterSchema = z
  .object({
    nombre: z
      .string()
      .trim()
      .min(1, "Requerido")
      .regex(
        IDENTIFIER_RE,
        "Solo letras, números y '_' (sin iniciar con número)",
      ),
    tipo: z.enum(["string", "number", "boolean"]),
    placeholder: z.string(),
    requerido: z.boolean(),
  })
  .superRefine((param, ctx) => {
    if (param.tipo === "number") {
      const raw = param.placeholder.trim();
      if (raw === "" || !Number.isFinite(Number(raw))) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["placeholder"],
          message: "Debe ser un número válido",
        });
      }
    } else if (param.tipo === "boolean") {
      const raw = param.placeholder.trim();
      if (raw !== "true" && raw !== "false") {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["placeholder"],
          message: 'Debe ser "true" o "false"',
        });
      }
    }
  });

export const pageConfigSchema = z
  .object({
    paginaPreset: z.enum(["A4", "LETTER", "CUSTOM"]),
    etiquetaAnchoMm: z.number().positive("Debe ser > 0"),
    etiquetaAltoMm: z.number().positive("Debe ser > 0"),
    paginaAnchoMm: z
      .number()

      .positive("Debe ser > 0"),
    paginaAltoMm: z.number().positive("Debe ser > 0"),
    paginaOrientacion: z.enum(["portrait", "landscape"]),
    margenSuperiorMm: z.number().min(0, "Mínimo 0"),
    margenInferiorMm: z.number().min(0, "Mínimo 0"),
    margenIzquierdoMm: z.number().min(0, "Mínimo 0"),
    margenDerechoMm: z.number().min(0, "Mínimo 0"),
    espaciadoXMm: z.number().min(0, "Mínimo 0"),
    espaciadoYMm: z.number().min(0, "Mínimo 0"),
    mostrarGuiasCorte: z.boolean(),
  })
  .superRefine((cfg, ctx) => {
    try {
      computeImposition(cfg, 1);
    } catch (err) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["etiquetaAnchoMm"],
        message:
          err instanceof Error
            ? err.message
            : "La etiqueta no cabe en la página",
      });
    }
  });

export const designFormSchema = z.object({
  nombre: z.string().trim().min(1, "El nombre del diseño es obligatorio"),
  htmlTemplate: z.string(),
  pageConfig: pageConfigSchema,
  parametros: z.array(parameterSchema).superRefine((params, ctx) => {
    const seen = new Map<string, number>();
    params.forEach((p, idx) => {
      const key = p.nombre.trim();
      if (!key) return;
      if (seen.has(key)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [idx, "nombre"],
          message: `Parámetro duplicado "${key}"`,
        });
      } else {
        seen.set(key, idx);
      }
    });
  }),
});

export type DesignFormValues = z.infer<typeof designFormSchema>;
export const designValidationSchema = toTypedSchema(designFormSchema);
