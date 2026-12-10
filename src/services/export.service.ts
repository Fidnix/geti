import { Channel, invoke } from "@tauri-apps/api/core";
import type { PageConfig } from "../types/design";

export interface ExportPayload {
  designName: string;
  pageConfig: PageConfig;
  svgs: string[];
}

export type ExportEvent =
  | { event: "started"; data: { totalLabels: number; totalPages: number } }
  | { event: "pdfProgress"; data: { current: number; total: number } }
  | { event: "zipProgress"; data: { current: number; total: number } }
  | { event: "finished"; data: { zipPath: string } };

export interface ExportResult {
  zipPath: string;
  fileName: string;
  totalLabels: number;
  totalPages: number;
}

export interface BackendError {
  code: string;
  message: string;
}

export function isBackendError(err: unknown): err is BackendError {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    "message" in err &&
    typeof (err as BackendError).code === "string" &&
    typeof (err as BackendError).message === "string"
  );
}

export async function exportLabelsZip(
  designName: string,
  pageConfig: PageConfig,
  svgs: string[],
  onProgress?: (ev: ExportEvent) => void,
): Promise<ExportResult> {
  const onEvent = new Channel<ExportEvent>();
  if (onProgress) {
    onEvent.onmessage = onProgress;
  }

  const payload: ExportPayload = {
    designName,
    pageConfig,
    svgs,
  };

  return invoke<ExportResult>("export_labels_zip", {
    payload,
    onEvent,
  });
}

export async function revealInDownloads(path: string): Promise<void> {
  await invoke<void>("reveal_in_downloads", { path });
}
