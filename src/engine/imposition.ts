import type { PageConfig } from "../types/design";
import type { ImpositionPlan, PageLayout, Placement } from "../types/render";

const EPSILON_MM = 1e-3;

function fitCount(usable: number, item: number, gap: number): number {
  if (usable + EPSILON_MM < item) return 0;
  return Math.floor((usable + gap + EPSILON_MM) / (item + gap));
}

export function computeImposition(
  cfg: PageConfig,
  totalLabels: number,
): ImpositionPlan {
  if (totalLabels <= 0) {
    throw new Error("No se recibieron etiquetas para calcular la página.");
  }
  if (
    cfg.etiquetaAnchoMm <= 0 ||
    cfg.etiquetaAltoMm <= 0 ||
    cfg.paginaAnchoMm <= 0 ||
    cfg.paginaAltoMm <= 0
  ) {
    throw new Error(
      "Las dimensiones de etiqueta y página deben ser mayores a 0 mm.",
    );
  }
  if (
    cfg.margenSuperiorMm < 0 ||
    cfg.margenInferiorMm < 0 ||
    cfg.margenIzquierdoMm < 0 ||
    cfg.margenDerechoMm < 0 ||
    cfg.espaciadoXMm < 0 ||
    cfg.espaciadoYMm < 0
  ) {
    throw new Error("Márgenes y espaciados no pueden ser negativos.");
  }

  const pageWidthMm =
    cfg.paginaOrientacion === "portrait" ? cfg.paginaAnchoMm : cfg.paginaAltoMm;
  const pageHeightMm =
    cfg.paginaOrientacion === "portrait" ? cfg.paginaAltoMm : cfg.paginaAnchoMm;

  const usableW = pageWidthMm - cfg.margenIzquierdoMm - cfg.margenDerechoMm;
  const usableH = pageHeightMm - cfg.margenSuperiorMm - cfg.margenInferiorMm;

  const cols = fitCount(usableW, cfg.etiquetaAnchoMm, cfg.espaciadoXMm);
  const rows = fitCount(usableH, cfg.etiquetaAltoMm, cfg.espaciadoYMm);

  if (cols === 0 || rows === 0) {
    throw new Error(
      `La etiqueta (${cfg.etiquetaAnchoMm}×${cfg.etiquetaAltoMm} mm) no cabe en el área útil (${Math.max(0, usableW).toFixed(1)}×${Math.max(0, usableH).toFixed(1)} mm).`,
    );
  }

  const perPage = cols * rows;
  const totalPages = Math.ceil(totalLabels / perPage);
  const pages: PageLayout[] = [];

  for (let pageIndex = 0; pageIndex < totalPages; pageIndex++) {
    const start = pageIndex * perPage;
    const end = Math.min(start + perPage, totalLabels);
    const placements: Placement[] = [];

    for (let slot = 0; slot < end - start; slot++) {
      const col = slot % cols;
      const row = Math.floor(slot / cols);
      placements.push({
        labelIndex: start + slot,
        xMm:
          cfg.margenIzquierdoMm +
          col * (cfg.etiquetaAnchoMm + cfg.espaciadoXMm),
        yMm:
          cfg.margenSuperiorMm + row * (cfg.etiquetaAltoMm + cfg.espaciadoYMm),
      });
    }

    pages.push({ pageIndex, placements });
  }

  return {
    pageWidthMm,
    pageHeightMm,
    labelWidthMm: cfg.etiquetaAnchoMm,
    labelHeightMm: cfg.etiquetaAltoMm,
    cols,
    rows,
    perPage,
    pages,
  };
}
