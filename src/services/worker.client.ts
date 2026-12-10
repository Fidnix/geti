import type { DesignParameter, PageConfig } from "../types/design";
import type {
  BatchRowError,
  Diagnostic,
  PreviewResult,
  WorkerRequest,
  WorkerResponse,
} from "../types/render";

export class PreviewError extends Error {
  constructor(
    message: string,
    public readonly diagnostics: Diagnostic[],
  ) {
    super(message);
  }
}

export class BatchValidationError extends Error {
  constructor(public readonly errors: BatchRowError[]) {
    super(`Se encontraron ${errors.length} errores de validación en el JSON.`);
  }
}

const worker = new Worker(new URL("../engine/worker.ts", import.meta.url), {
  type: "module",
});

let nextId = 1;
const pending = new Map<
  number,
  {
    resolve: (value: any) => void;
    reject: (reason: any) => void;
    onProgress?: (current: number, total: number) => void;
  }
>();

worker.onmessage = (ev: MessageEvent<WorkerResponse>) => {
  const msg = ev.data;
  const entry = pending.get(msg.id);
  if (!entry) return;

  if (msg.type === "batch:progress") {
    entry.onProgress?.(msg.current, msg.total);
    return;
  }

  pending.delete(msg.id);

  switch (msg.type) {
    case "preview:ok":
      entry.resolve(msg.result);
      break;
    case "preview:err":
      entry.reject(new PreviewError(msg.error, msg.diagnostics));
      break;
    case "batch:ok":
      entry.resolve(msg.svgs);
      break;
    case "batch:validation_err":
      entry.reject(new BatchValidationError(msg.errors));
      break;
    case "batch:err":
      entry.reject(new Error(msg.error));
      break;
  }
};

export function renderPreviewInWorker(
  html: string,
  params: DesignParameter[],
  pageConfig: PageConfig,
): Promise<PreviewResult> {
  const id = nextId++;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    const req: WorkerRequest = {
      id,
      type: "preview",
      html,
      params,
      pageConfig,
    };
    worker.postMessage(req);
  });
}

export function generateSvgBatchInWorker(
  html: string,
  params: DesignParameter[],
  pageConfig: PageConfig,
  rows: unknown[],
  onProgress?: (current: number, total: number) => void,
): Promise<string[]> {
  const id = nextId++;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject, onProgress });
    const req: WorkerRequest = {
      id,
      type: "batch",
      html,
      params,
      pageConfig,
      rows,
    };
    worker.postMessage(req);
  });
}
