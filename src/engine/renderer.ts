import satori, { type Font } from "satori";
import { PX_PER_MM } from "./whitelist";
import { materializeSatoriTree, type CompiledTemplate } from "./parser";
import type { PageConfig } from "../types/design";
import type { Diagnostic, EvalContext } from "../types/render";

let fontsPromise: Promise<Font[]> | null = null;

async function loadEmbeddedFonts(): Promise<Font[]> {
  if (!fontsPromise) {
    fontsPromise = Promise.all([
      fetchFont("/fonts/Inter-Regular.ttf", "Inter", 400),
      fetchFont("/fonts/Inter-Bold.ttf", "Inter", 700),
      fetchFont("/fonts/JetBrainsMono-Regular.ttf", "JetBrains Mono", 400),
    ]);
  }
  return fontsPromise;
}

async function fetchFont(
  url: string,
  name: string,
  weight: 400 | 700,
): Promise<Font> {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(
      `No se pudo cargar la fuente embebida "${url}" (${res.status}).`,
    );
  }
  return { name, data: await res.arrayBuffer(), weight, style: "normal" };
}

export async function renderLabelSvg(
  compiled: CompiledTemplate,
  ctx: EvalContext,
  pageConfig: PageConfig,
  diagnostics?: Diagnostic[],
): Promise<string> {
  const fonts = await loadEmbeddedFonts();
  const widthPx = Math.max(
    1,
    Math.round(pageConfig.etiquetaAnchoMm * PX_PER_MM),
  );
  const heightPx = Math.max(
    1,
    Math.round(pageConfig.etiquetaAltoMm * PX_PER_MM),
  );

  const vnode = materializeSatoriTree(compiled, ctx, diagnostics);

  const rawSvg = await satori(vnode as any, {
    width: widthPx,
    height: heightPx,
    fonts,
  });

  return rewriteSvgPhysicalSize(
    rawSvg,
    pageConfig.etiquetaAnchoMm,
    pageConfig.etiquetaAltoMm,
  );
}

function rewriteSvgPhysicalSize(
  svg: string,
  widthMm: number,
  heightMm: number,
): string {
  return svg.replace(/<svg\b([^>]*)>/, (_match, attrs: string) => {
    const cleaned = attrs
      .replace(/\swidth="[^"]*"/g, "")
      .replace(/\sheight="[^"]*"/g, "")
      .replace(/\soverflow="[^"]*"/g, "");
    return `<svg${cleaned} width="${widthMm}mm" height="${heightMm}mm" overflow="hidden">`;
  });
}
