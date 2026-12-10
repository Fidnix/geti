import type Database from "@tauri-apps/plugin-sql";
import { getDb } from "./db";
import { computeImposition } from "../engine/imposition";
import type {
  DesignDetail,
  DesignParameter,
  DesignParameterInput,
  DesignSummary,
  PageOrientation,
  PagePreset,
  ParameterType,
  SaveDesignPayload,
} from "../types/design";

// --- Tipos crudos de SQLite (snake_case) ---

interface DesignSummaryRow {
  id: number;
  nombre: string;
  preview_svg: string | null;
  etiqueta_ancho_mm: number;
  etiqueta_alto_mm: number;
  parametros_count: number;
  actualizado_en: string;
}

interface DesignRow {
  id: number;
  nombre: string;
  html_template: string;
  preview_svg: string | null;
  etiqueta_ancho_mm: number;
  etiqueta_alto_mm: number;
  pagina_preset: PagePreset;
  pagina_ancho_mm: number;
  pagina_alto_mm: number;
  pagina_orientacion: PageOrientation;
  margen_superior_mm: number;
  margen_inferior_mm: number;
  margen_izquierdo_mm: number;
  margen_derecho_mm: number;
  espaciado_x_mm: number;
  espaciado_y_mm: number;
  mostrar_guias_corte: number;
  creado_en: string;
  actualizado_en: string;
}

interface ParameterRow {
  id: number;
  nombre: string;
  tipo: ParameterType;
  placeholder: string;
  requerido: number;
  orden: number;
}

// --- Validación previa a persistencia ---

const IDENTIFIER_RE = /^[a-zA-Z_][a-zA-Z0-9_]*$/;

function validatePayload(payload: SaveDesignPayload): void {
  if (!payload.nombre.trim()) {
    throw new Error("El nombre del diseño no puede estar vacío.");
  }

  // Lanza error si las medidas son inválidas o la etiqueta no cabe en la hoja
  computeImposition(payload.pageConfig, 1);

  const seen = new Set<string>();
  for (const param of payload.parametros) {
    const name = param.nombre.trim();
    if (!IDENTIFIER_RE.test(name)) {
      throw new Error(`Nombre de parámetro inválido: "${name}".`);
    }
    if (seen.has(name)) {
      throw new Error(`Parámetro duplicado: "${name}".`);
    }
    seen.add(name);

    if (param.tipo === "number") {
      const n = Number(param.placeholder.trim());
      if (param.placeholder.trim() === "" || !Number.isFinite(n)) {
        throw new Error(
          `El placeholder de "${name}" debe ser un número válido.`,
        );
      }
    } else if (param.tipo === "boolean") {
      const b = param.placeholder.trim();
      if (b !== "true" && b !== "false") {
        throw new Error(
          `El placeholder de "${name}" debe ser "true" o "false".`,
        );
      }
    }
  }
}

// --- Inserción multifila en una sola sentencia ---

async function insertParametersBatch(
  db: Database,
  designId: number,
  params: DesignParameterInput[],
): Promise<void> {
  if (params.length === 0) return;

  const placeholders: string[] = [];
  const values: unknown[] = [];

  params.forEach((p, idx) => {
    const base = idx * 6;
    placeholders.push(
      `($${base + 1}, $${base + 2}, $${base + 3}, $${base + 4}, $${base + 5}, $${base + 6})`,
    );
    values.push(
      designId,
      p.nombre.trim(),
      p.tipo,
      p.placeholder,
      p.requerido ? 1 : 0,
      idx,
    );
  });

  await db.execute(
    `INSERT INTO diseno_parametros (diseno_id, nombre, tipo, placeholder, requerido, orden)
     VALUES ${placeholders.join(", ")}`,
    values,
  );
}

// --- Operaciones CRUD ---

export const designsRepo = {
  async list(): Promise<DesignSummary[]> {
    const db = await getDb();
    const rows = await db.select<DesignSummaryRow[]>(
      `SELECT
        d.id,
        d.nombre,
        d.preview_svg,
        d.etiqueta_ancho_mm,
        d.etiqueta_alto_mm,
        d.actualizado_en,
        (SELECT COUNT(*) FROM diseno_parametros p WHERE p.diseno_id = d.id) AS parametros_count
       FROM disenos d
       ORDER BY d.actualizado_en DESC, d.id DESC`,
    );

    return rows.map((r) => ({
      id: r.id,
      nombre: r.nombre,
      previewSvg: r.preview_svg,
      etiquetaAnchoMm: r.etiqueta_ancho_mm,
      etiquetaAltoMm: r.etiqueta_alto_mm,
      parametrosCount: r.parametros_count,
      actualizadoEn: r.actualizado_en,
    }));
  },

  async getById(id: number): Promise<DesignDetail> {
    const db = await getDb();

    const [row] = await db.select<DesignRow[]>(
      `SELECT
        id, nombre, html_template, preview_svg,
        etiqueta_ancho_mm, etiqueta_alto_mm,
        pagina_preset, pagina_ancho_mm, pagina_alto_mm, pagina_orientacion,
        margen_superior_mm, margen_inferior_mm, margen_izquierdo_mm, margen_derecho_mm,
        espaciado_x_mm, espaciado_y_mm, mostrar_guias_corte,
        creado_en, actualizado_en
       FROM disenos
       WHERE id = $1`,
      [id],
    );

    if (!row) {
      throw new Error(`No se encontró el diseño con id ${id}.`);
    }

    const paramRows = await db.select<ParameterRow[]>(
      `SELECT id, nombre, tipo, placeholder, requerido, orden
       FROM diseno_parametros
       WHERE diseno_id = $1
       ORDER BY orden ASC, id ASC`,
      [id],
    );

    const parametros: DesignParameter[] = paramRows.map((p) => ({
      id: p.id,
      nombre: p.nombre,
      tipo: p.tipo,
      placeholder: p.placeholder,
      requerido: p.requerido !== 0,
      orden: p.orden,
    }));

    return {
      id: row.id,
      nombre: row.nombre,
      htmlTemplate: row.html_template,
      previewSvg: row.preview_svg,
      pageConfig: {
        paginaPreset: row.pagina_preset,
        etiquetaAnchoMm: row.etiqueta_ancho_mm,
        etiquetaAltoMm: row.etiqueta_alto_mm,
        paginaAnchoMm: row.pagina_ancho_mm,
        paginaAltoMm: row.pagina_alto_mm,
        paginaOrientacion: row.pagina_orientacion,
        margenSuperiorMm: row.margen_superior_mm,
        margenInferiorMm: row.margen_inferior_mm,
        margenIzquierdoMm: row.margen_izquierdo_mm,
        margenDerechoMm: row.margen_derecho_mm,
        espaciadoXMm: row.espaciado_x_mm,
        espaciadoYMm: row.espaciado_y_mm,
        mostrarGuiasCorte: row.mostrar_guias_corte !== 0,
      },
      parametros,
      creadoEn: row.creado_en,
      actualizadoEn: row.actualizado_en,
    };
  },

  async create(payload: SaveDesignPayload): Promise<DesignDetail> {
    validatePayload(payload);
    const db = await getDb();
    const c = payload.pageConfig;

    const res = await db.execute(
      `INSERT INTO disenos (
        nombre, html_template, preview_svg,
        etiqueta_ancho_mm, etiqueta_alto_mm,
        pagina_preset, pagina_ancho_mm, pagina_alto_mm, pagina_orientacion,
        margen_superior_mm, margen_inferior_mm, margen_izquierdo_mm, margen_derecho_mm,
        espaciado_x_mm, espaciado_y_mm, mostrar_guias_corte
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)`,
      [
        payload.nombre.trim(),
        payload.htmlTemplate,
        payload.previewSvg,
        c.etiquetaAnchoMm,
        c.etiquetaAltoMm,
        c.paginaPreset,
        c.paginaAnchoMm,
        c.paginaAltoMm,
        c.paginaOrientacion,
        c.margenSuperiorMm,
        c.margenInferiorMm,
        c.margenIzquierdoMm,
        c.margenDerechoMm,
        c.espaciadoXMm,
        c.espaciadoYMm,
        c.mostrarGuiasCorte ? 1 : 0,
      ],
    );

    if (res.lastInsertId == null) {
      throw new Error("No se obtuvo el ID del diseño recién creado.");
    }

    await insertParametersBatch(db, res.lastInsertId, payload.parametros);
    return this.getById(res.lastInsertId);
  },

  async update(id: number, payload: SaveDesignPayload): Promise<DesignDetail> {
    validatePayload(payload);
    const db = await getDb();
    const c = payload.pageConfig;

    const res = await db.execute(
      `UPDATE disenos
       SET
        nombre = $1,
        html_template = $2,
        preview_svg = $3,
        etiqueta_ancho_mm = $4,
        etiqueta_alto_mm = $5,
        pagina_preset = $6,
        pagina_ancho_mm = $7,
        pagina_alto_mm = $8,
        pagina_orientacion = $9,
        margen_superior_mm = $10,
        margen_inferior_mm = $11,
        margen_izquierdo_mm = $12,
        margen_derecho_mm = $13,
        espaciado_x_mm = $14,
        espaciado_y_mm = $15,
        mostrar_guias_corte = $16,
        actualizado_en = datetime('now')
       WHERE id = $17`,
      [
        payload.nombre.trim(),
        payload.htmlTemplate,
        payload.previewSvg,
        c.etiquetaAnchoMm,
        c.etiquetaAltoMm,
        c.paginaPreset,
        c.paginaAnchoMm,
        c.paginaAltoMm,
        c.paginaOrientacion,
        c.margenSuperiorMm,
        c.margenInferiorMm,
        c.margenIzquierdoMm,
        c.margenDerechoMm,
        c.espaciadoXMm,
        c.espaciadoYMm,
        c.mostrarGuiasCorte ? 1 : 0,
        id,
      ],
    );

    if (res.rowsAffected === 0) {
      throw new Error(`No se encontró el diseño con id ${id}.`);
    }

    await db.execute("DELETE FROM diseno_parametros WHERE diseno_id = $1", [
      id,
    ]);
    await insertParametersBatch(db, id, payload.parametros);

    return this.getById(id);
  },

  async delete(id: number): Promise<void> {
    const db = await getDb();
    const res = await db.execute("DELETE FROM disenos WHERE id = $1", [id]);

    if (res.rowsAffected === 0) {
      throw new Error(`No se encontró el diseño con id ${id}.`);
    }
  },
};
