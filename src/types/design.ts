export type PagePreset = "A4" | "LETTER" | "CUSTOM";
export type PageOrientation = "portrait" | "landscape";
export type ParameterType = "string" | "number" | "boolean";

export interface PageConfig {
  paginaPreset: PagePreset;
  etiquetaAnchoMm: number;
  etiquetaAltoMm: number;
  paginaAnchoMm: number;
  paginaAltoMm: number;
  paginaOrientacion: PageOrientation;
  margenSuperiorMm: number;
  margenInferiorMm: number;
  margenIzquierdoMm: number;
  margenDerechoMm: number;
  espaciadoXMm: number;
  espaciadoYMm: number;
  mostrarGuiasCorte: boolean;
}

export interface DesignParameter {
  id: number;
  nombre: string;
  tipo: ParameterType;
  placeholder: string;
  requerido: boolean;
  orden: number;
}

export interface DesignParameterInput {
  nombre: string;
  tipo: ParameterType;
  placeholder: string;
  requerido: boolean;
}

export interface DesignSummary {
  id: number;
  nombre: string;
  previewSvg: string | null;
  etiquetaAnchoMm: number;
  etiquetaAltoMm: number;
  parametrosCount: number;
  actualizadoEn: string;
}

export interface DesignDetail {
  id: number;
  nombre: string;
  htmlTemplate: string;
  previewSvg: string | null;
  pageConfig: PageConfig;
  parametros: DesignParameter[];
  creadoEn: string;
  actualizadoEn: string;
}

export interface SaveDesignPayload {
  nombre: string;
  htmlTemplate: string;
  previewSvg: string | null;
  pageConfig: PageConfig;
  parametros: DesignParameterInput[];
}

export const PAGE_PRESET_DIMENSIONS: Record<
  Exclude<PagePreset, "CUSTOM">,
  { widthMm: number; heightMm: number }
> = {
  A4: { widthMm: 210, heightMm: 297 },
  LETTER: { widthMm: 215.9, heightMm: 279.4 },
};

export const DEFAULT_PAGE_CONFIG: PageConfig = {
  paginaPreset: "A4",
  etiquetaAnchoMm: 50,
  etiquetaAltoMm: 30,
  paginaAnchoMm: 210,
  paginaAltoMm: 297,
  paginaOrientacion: "portrait",
  margenSuperiorMm: 10,
  margenInferiorMm: 10,
  margenIzquierdoMm: 10,
  margenDerechoMm: 10,
  espaciadoXMm: 2,
  espaciadoYMm: 2,
  mostrarGuiasCorte: false,
};
