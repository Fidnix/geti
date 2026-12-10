import { computeImposition } from "./imposition";
import { compileHtmlTemplate } from "./parser";
import { renderLabelSvg } from "./renderer";
import {
  buildPlaceholderContext,
  collectTemplateParamDiagnostics,
  validateBatchRows,
} from "./validator";
import type { WorkerRequest, WorkerResponse } from "../types/render";

function post(msg: WorkerResponse) {
  self.postMessage(msg);
}

self.onmessage = async (ev: MessageEvent<WorkerRequest>) => {
  const req = ev.data;

  if (req.type === "preview") {
    try {
      const imposition = computeImposition(req.pageConfig, 1);
      const compiled = compileHtmlTemplate(req.html);
      const diagnostics = collectTemplateParamDiagnostics(compiled, req.params);

      const blocking = diagnostics.find((d) => d.level === "error");
      if (blocking) {
        post({
          id: req.id,
          type: "preview:err",
          error: blocking.message,
          diagnostics,
        });
        return;
      }

      const ctx = buildPlaceholderContext(req.params);
      const svg = await renderLabelSvg(
        compiled,
        ctx,
        req.pageConfig,
        diagnostics,
      );

      post({
        id: req.id,
        type: "preview:ok",
        result: { svg, diagnostics, imposition },
      });
    } catch (err) {
      post({
        id: req.id,
        type: "preview:err",
        error: err instanceof Error ? err.message : String(err),
        diagnostics: [],
      });
    }
    return;
  }

  if (req.type === "batch") {
    try {
      if (!Array.isArray(req.rows) || req.rows.length === 0) {
        post({
          id: req.id,
          type: "batch:err",
          error:
            "El archivo JSON debe contener un array con al menos un registro.",
        });
        return;
      }

      computeImposition(req.pageConfig, req.rows.length);
      const compiled = compileHtmlTemplate(req.html);
      const paramDiagnostics = collectTemplateParamDiagnostics(
        compiled,
        req.params,
      );
      const undeclared = paramDiagnostics.find((d) => d.level === "error");
      if (undeclared) {
        post({ id: req.id, type: "batch:err", error: undeclared.message });
        return;
      }

      // Fase 1: validación atómica de todas las filas
      const { contexts, errors } = validateBatchRows(
        req.rows,
        req.params,
        compiled,
      );
      if (errors.length > 0) {
        post({ id: req.id, type: "batch:validation_err", errors });
        return;
      }

      // Fase 2: renderizado vectorial con Satori
      const svgs: string[] = new Array(contexts.length);
      for (let i = 0; i < contexts.length; i++) {
        svgs[i] = await renderLabelSvg(compiled, contexts[i], req.pageConfig);
        post({
          id: req.id,
          type: "batch:progress",
          current: i + 1,
          total: contexts.length,
        });
      }

      post({ id: req.id, type: "batch:ok", svgs });
    } catch (err) {
      post({
        id: req.id,
        type: "batch:err",
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }
};
