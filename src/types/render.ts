import type { DesignParameter, PageConfig } from "./design";

export type Primitive = string | number | boolean | null;
export type EvalContext = Record<string, Primitive>;

export interface Diagnostic {
  level: "error" | "warning";
  source: string;
  message: string;
}

export interface BatchRowError {
  /** Índice base 1 para mostrar al usuario */
  row: number;
  source: string;
  message: string;
  /** Fragmento truncado del objeto JSON para ubicar la fila rápido */
  rowSummary: string;
}

export interface Placement {
  labelIndex: number;
  xMm: number;
  yMm: number;
}

export interface PageLayout {
  pageIndex: number;
  placements: Placement[];
}

export interface ImpositionPlan {
  pageWidthMm: number;
  pageHeightMm: number;
  labelWidthMm: number;
  labelHeightMm: number;
  cols: number;
  rows: number;
  perPage: number;
  pages: PageLayout[];
}

export interface PreviewResult {
  svg: string;
  diagnostics: Diagnostic[];
  imposition: ImpositionPlan;
}

export type WorkerRequest =
  | {
      id: number;
      type: "preview";
      html: string;
      params: DesignParameter[];
      pageConfig: PageConfig;
    }
  | {
      id: number;
      type: "batch";
      html: string;
      params: DesignParameter[];
      pageConfig: PageConfig;
      rows: unknown[];
    };

export type WorkerResponse =
  | { id: number; type: "preview:ok"; result: PreviewResult }
  | {
      id: number;
      type: "preview:err";
      error: string;
      diagnostics: Diagnostic[];
    }
  | { id: number; type: "batch:progress"; current: number; total: number }
  | { id: number; type: "batch:ok"; svgs: string[] }
  | { id: number; type: "batch:validation_err"; errors: BatchRowError[] }
  | { id: number; type: "batch:err"; error: string };
