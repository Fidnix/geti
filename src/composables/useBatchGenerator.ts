import { ref } from "vue";
import type { DesignDetail } from "../types/design";
import type { BatchRowError } from "../types/render";
import {
  BatchValidationError,
  generateSvgBatchInWorker,
} from "../services/worker.client";
import {
  exportLabelsZip,
  revealInDownloads,
  type ExportResult,
} from "../services/export.service";

export type GenerationPhase =
  "idle" | "rendering_svgs" | "building_pdf" | "writing_zip" | "done" | "error";

export function useBatchGenerator() {
  const phase = ref<GenerationPhase>("idle");
  const progress = ref(0);
  const statusText = ref("");
  const rowErrors = ref<BatchRowError[]>([]);
  const fatalError = ref<string | null>(null);
  const result = ref<ExportResult | null>(null);

  function reset() {
    phase.value = "idle";
    progress.value = 0;
    statusText.value = "";
    rowErrors.value = [];
    fatalError.value = null;
    result.value = null;
  }

  async function generateFromFile(design: DesignDetail, file: File) {
    reset();

    let parsed: unknown;
    try {
      parsed = JSON.parse(await file.text());
    } catch {
      phase.value = "error";
      fatalError.value = "El archivo seleccionado no es un JSON válido.";
      return;
    }

    if (!Array.isArray(parsed) || parsed.length === 0) {
      phase.value = "error";
      fatalError.value = "El JSON debe ser un arreglo no vacío de objetos.";
      return;
    }

    try {
      // 1. Validación atómica + generación de SVGs en Web Worker (0% -> 60%)
      phase.value = "rendering_svgs";
      statusText.value = `Validando y generando ${parsed.length} etiquetas...`;

      const svgs = await generateSvgBatchInWorker(
        design.htmlTemplate,
        design.parametros,
        design.pageConfig,
        parsed,
        (current, total) => {
          progress.value = Math.round((current / total) * 60);
          statusText.value = `Renderizando SVG ${current} / ${total}`;
        },
      );

      // 2. Ensamblado PDF + ZIP en Rust (60% -> 100%)
      phase.value = "building_pdf";
      statusText.value = "Ensamblando PDF vectorial...";

      const exportRes = await exportLabelsZip(
        design.nombre,
        design.pageConfig,
        svgs,
        (ev) => {
          if (ev.event === "pdfProgress") {
            progress.value =
              60 + Math.round((ev.data.current / ev.data.total) * 25);
            statusText.value = `Agregando al PDF ${ev.data.current} / ${ev.data.total}`;
          } else if (ev.event === "zipProgress") {
            phase.value = "writing_zip";
            progress.value =
              85 + Math.round((ev.data.current / ev.data.total) * 15);
            statusText.value = `Empaquetando ZIP ${ev.data.current} / ${ev.data.total}`;
          }
        },
      );

      progress.value = 100;
      phase.value = "done";
      statusText.value = `${exportRes.totalLabels} etiquetas en ${exportRes.totalPages} páginas.`;
      result.value = exportRes;
    } catch (err) {
      phase.value = "error";
      console.error(err);
      if (err instanceof BatchValidationError) {
        rowErrors.value = err.errors;
        fatalError.value = err.message;
      } else {
        fatalError.value =
          typeof err === "object" && err !== null && "message" in err
            ? String((err as { message: unknown }).message)
            : String(err);
      }
    }
  }

  async function openResultInDownloads() {
    if (!result.value) return;
    await revealInDownloads(result.value.zipPath);
  }

  return {
    phase,
    progress,
    statusText,
    rowErrors,
    fatalError,
    result,
    reset,
    generateFromFile,
    openResultInDownloads,
  };
}
