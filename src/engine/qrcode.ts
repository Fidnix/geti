import { encode } from "uqr";
import { PX_PER_MM, parseAndValidateStyle, parseSizeToPx } from "./whitelist";
import type { Diagnostic } from "../types/render";

export type QrEcc = "L" | "M" | "Q" | "H";

export interface QrOptions {
  ecc: QrEcc;
  sizePx: number;
  margin: number;
  fg: string;
  bg: string;
  style: Record<string, string | number>;
}

export interface SatoriNode {
  type: string;
  props: Record<string, unknown>;
}

const VALID_ECC = new Set<QrEcc>(["L", "M", "Q", "H"]);
const HEX_COLOR_RE = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

export function parseQrAttributes(
  attrs: Record<string, string>,
  diagnostics?: Diagnostic[],
): QrOptions {
  const eccRaw = (attrs.ecc ?? "M").trim().toUpperCase() as QrEcc;
  if (!VALID_ECC.has(eccRaw)) {
    throw new Error(
      `<qrcode> atributo ecc inválido: "${attrs.ecc}" (usa L, M, Q o H).`,
    );
  }

  const sizePx = attrs.size ? parseSizeToPx(attrs.size) : 64;

  const margin = attrs.margin !== undefined ? Number(attrs.margin) : 2;
  if (!Number.isInteger(margin) || margin < 0 || margin > 10) {
    throw new Error(
      `<qrcode> atributo margin debe ser un entero entre 0 y 10.`,
    );
  }
  if (margin < 2 && diagnostics) {
    diagnostics.push({
      level: "warning",
      source: "<qrcode>",
      message: `margin=${margin} es menor al mínimo recomendado (2 módulos de quiet zone).`,
    });
  }

  const fg = (attrs.fg ?? "#000000").trim();
  const bg = (attrs.bg ?? "#ffffff").trim();
  if (!HEX_COLOR_RE.test(fg)) {
    throw new Error(
      `<qrcode> color fg inválido: "${fg}" (usa #RGB o #RRGGBB).`,
    );
  }
  if (bg.toLowerCase() !== "transparent" && !HEX_COLOR_RE.test(bg)) {
    throw new Error(
      `<qrcode> color bg inválido: "${bg}" (usa #RGB, #RRGGBB o transparent).`,
    );
  }
  if (fg.toLowerCase() === bg.toLowerCase()) {
    throw new Error(
      `<qrcode> fg y bg no pueden tener el mismo color ("${fg}").`,
    );
  }

  const style = attrs.style ? parseAndValidateStyle(attrs.style) : {};

  return { ecc: eccRaw, sizePx, margin, fg, bg, style };
}

export function buildQrSatoriNode(
  rawPayload: string,
  opts: QrOptions,
  diagnostics?: Diagnostic[],
): SatoriNode {
  const payload = rawPayload.trim();
  if (!payload) {
    throw new Error("El payload de <qrcode> está vacío.");
  }

  let matrix: boolean[][];
  let size: number;
  try {
    const res = encode(payload, { ecc: opts.ecc, border: 0 });
    matrix = res.data;
    size = res.size;
  } catch {
    const byteLen = new TextEncoder().encode(payload).length;
    throw new Error(
      `El payload del <qrcode> (${byteLen} bytes) supera la capacidad para nivel ECC "${opts.ecc}".`,
    );
  }

  const total = size + opts.margin * 2;
  const moduleMm = opts.sizePx / PX_PER_MM / total;
  if (moduleMm < 0.35 && diagnostics) {
    diagnostics.push({
      level: "warning",
      source: "<qrcode>",
      message: `Cada módulo del QR mide ${moduleMm.toFixed(2)} mm (< 0.35 mm); podría dificultar la lectura impresa.`,
    });
  }

  let d = "";
  for (let y = 0; y < size; y++) {
    let runStart = -1;
    for (let x = 0; x <= size; x++) {
      const isDark = x < size && matrix[y][x];
      if (isDark && runStart === -1) {
        runStart = x;
      } else if (!isDark && runStart !== -1) {
        const len = x - runStart;
        d += `M${runStart + opts.margin} ${y + opts.margin}h${len}v1h-${len}Z`;
        runStart = -1;
      }
    }
  }

  const children: SatoriNode[] = [];
  if (opts.bg.toLowerCase() !== "transparent") {
    children.push({
      type: "rect",
      props: { x: 0, y: 0, width: total, height: total, fill: opts.bg },
    });
  }
  children.push({
    type: "path",
    props: { d, fill: opts.fg },
  });

  return {
    type: "svg",
    props: {
      width: Math.round(opts.sizePx),
      height: Math.round(opts.sizePx),
      viewBox: `0 0 ${total} ${total}`,
      style: { flexShrink: 0, ...opts.style },
      children,
    },
  };
}
