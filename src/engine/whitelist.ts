export const PX_PER_MM = 96 / 25.4;
export const PX_PER_PT = 96 / 72;

export const ALLOWED_FONTS = new Set(["Inter", "JetBrains Mono"]);

export const ALLOWED_HTML_TAGS = new Set([
  "div",
  "section",
  "header",
  "footer",
  "main",
  "article",
  "span",
  "p",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "strong",
  "b",
  "em",
  "i",
  "small",
  "blockquote",
  "br",
  "hr",
  "ul",
  "ol",
  "li",
  "img",
  "qrcode",
]);

export const ALLOWED_SVG_TAGS = new Set([
  "svg",
  "path",
  "rect",
  "circle",
  "line",
  "polyline",
  "polygon",
  "g",
]);

export const BLOCK_CONTAINER_TAGS = new Set([
  "div",
  "section",
  "header",
  "footer",
  "main",
  "article",
  "blockquote",
  "ul",
  "ol",
  "li",
]);

const ALLOWED_ATTRS_BY_TAG: Record<string, Set<string>> = {
  "*": new Set(["style"]),
  img: new Set(["src", "width", "height", "alt", "style"]),
  qrcode: new Set(["ecc", "size", "margin", "fg", "bg", "style"]),
  svg: new Set(["width", "height", "viewbox", "fill", "stroke", "style"]),
  path: new Set([
    "d",
    "fill",
    "stroke",
    "stroke-width",
    "stroke-linecap",
    "stroke-linejoin",
    "transform",
  ]),
  rect: new Set([
    "x",
    "y",
    "width",
    "height",
    "rx",
    "ry",
    "fill",
    "stroke",
    "stroke-width",
    "transform",
  ]),
  circle: new Set([
    "cx",
    "cy",
    "r",
    "fill",
    "stroke",
    "stroke-width",
    "transform",
  ]),
  line: new Set([
    "x1",
    "y1",
    "x2",
    "y2",
    "stroke",
    "stroke-width",
    "stroke-linecap",
    "transform",
  ]),
  polyline: new Set(["points", "fill", "stroke", "stroke-width", "transform"]),
  polygon: new Set(["points", "fill", "stroke", "stroke-width", "transform"]),
  g: new Set(["fill", "stroke", "stroke-width", "transform"]),
};

const SVG_ATTR_CASE_MAP: Record<string, string> = {
  viewbox: "viewBox",
  "stroke-width": "strokeWidth",
  "stroke-linecap": "strokeLinecap",
  "stroke-linejoin": "strokeLinejoin",
};

const FORBIDDEN_CSS_PROPS = new Set([
  "filter",
  "backdrop-filter",
  "box-shadow",
  "text-shadow",
  "mix-blend-mode",
  "background-blend-mode",
  "clip-path",
  "mask",
  "mask-image",
  "perspective",
]);

const ALLOWED_CSS_PROPS = new Set([
  "display",
  "position",
  "top",
  "right",
  "bottom",
  "left",
  "inset",
  "z-index",
  "overflow",
  "visibility",
  "flex",
  "flex-direction",
  "flex-wrap",
  "flex-grow",
  "flex-shrink",
  "flex-basis",
  "justify-content",
  "align-items",
  "align-content",
  "align-self",
  "gap",
  "row-gap",
  "column-gap",
  "order",
  "grid-template-columns",
  "grid-template-rows",
  "grid-column",
  "grid-row",
  "grid-area",
  "justify-items",
  "justify-self",
  "place-items",
  "place-content",
  "place-self",
  "width",
  "height",
  "min-width",
  "min-height",
  "max-width",
  "max-height",
  "margin",
  "margin-top",
  "margin-right",
  "margin-bottom",
  "margin-left",
  "padding",
  "padding-top",
  "padding-right",
  "padding-bottom",
  "padding-left",
  "box-sizing",
  "aspect-ratio",
  "font-family",
  "font-size",
  "font-weight",
  "font-style",
  "line-height",
  "letter-spacing",
  "text-align",
  "text-transform",
  "text-decoration",
  "white-space",
  "word-break",
  "overflow-wrap",
  "text-overflow",
  "line-clamp",
  "color",
  "background-color",
  "background",
  "background-image",
  "opacity",
  "border",
  "border-top",
  "border-right",
  "border-bottom",
  "border-left",
  "border-width",
  "border-style",
  "border-color",
  "border-radius",
  "border-top-left-radius",
  "border-top-right-radius",
  "border-bottom-left-radius",
  "border-bottom-right-radius",
  "object-fit",
  "object-position",
  "transform",
  "transform-origin",
  "background-image",
  "background-size",
  "background-position",
  "background-repeat",
]);

const ALLOWED_DISPLAY_VALUES = new Set([
  "flex",
  "grid",
  "block",
  "inline",
  "inline-flex",
  "none",
]);

const DATA_BG_RE =
  /^url\(\s*['"]?data:image\/(png|jpeg|jpg|svg\+xml);base64,[a-zA-Z0-9+/=]+['"]?\s*\)$/;

export function isAllowedTag(tag: string): boolean {
  return ALLOWED_HTML_TAGS.has(tag) || ALLOWED_SVG_TAGS.has(tag);
}

export function isAllowedAttr(tag: string, attr: string): boolean {
  if (attr.startsWith("on")) return false;
  const set = ALLOWED_ATTRS_BY_TAG[tag] ?? ALLOWED_ATTRS_BY_TAG["*"];
  return set.has(attr);
}

export function normalizeSvgAttrName(attr: string): string {
  return SVG_ATTR_CASE_MAP[attr] ?? attr;
}

export function normalizePhysicalUnits(value: string): string {
  return value
    .replace(
      /(-?\d+(?:\.\d+)?)mm\b/gi,
      (_, n) => `${(Number(n) * PX_PER_MM).toFixed(3)}px`,
    )
    .replace(
      /(-?\d+(?:\.\d+)?)pt\b/gi,
      (_, n) => `${(Number(n) * PX_PER_PT).toFixed(3)}px`,
    );
}

export function parseSizeToPx(raw: string): number {
  const trimmed = raw.trim().toLowerCase();
  const match = /^(\d+(?:\.\d+)?)(mm|px|pt)?$/.exec(trimmed);
  if (!match) {
    throw new Error(`Medida inválida: "${raw}" (usa mm, px o pt).`);
  }
  const num = Number(match[1]);
  const unit = match[2] ?? "px";
  if (num <= 0) throw new Error(`La medida debe ser mayor a 0: "${raw}".`);
  if (unit === "mm") return num * PX_PER_MM;
  if (unit === "pt") return num * PX_PER_PT;
  return num;
}

function kebabToCamel(prop: string): string {
  return prop.replace(/-([a-z])/g, (_, ch: string) => ch.toUpperCase());
}

function splitCssDeclarations(rawStyle: string): string[] {
  const parts: string[] = [];
  let current = "";
  let parenDepth = 0;
  let quote: "'" | '"' | null = null;

  for (let i = 0; i < rawStyle.length; i++) {
    const ch = rawStyle[i];
    if (quote) {
      if (ch === quote && rawStyle[i - 1] !== "\\") quote = null;
      current += ch;
      continue;
    }
    if (ch === "'" || ch === '"') quote = ch;
    else if (ch === "(") parenDepth++;
    else if (ch === ")" && parenDepth > 0) parenDepth--;
    else if (ch === ";" && parenDepth === 0) {
      if (current.trim()) parts.push(current.trim());
      current = "";
      continue;
    }
    current += ch;
  }

  if (current.trim()) parts.push(current.trim());
  return parts;
}

export function parseAndValidateStyle(
  styleRaw: string,
): Record<string, string | number> {
  const result: Record<string, string | number> = {};
  if (!styleRaw.trim()) return result;

  for (const decl of splitCssDeclarations(styleRaw)) {
    const trimmed = decl.trim();
    if (!trimmed) continue;

    const colonIdx = trimmed.indexOf(":");
    if (colonIdx === -1) {
      throw new Error(`Declaración CSS mal formada: "${trimmed}".`);
    }

    const prop = trimmed.slice(0, colonIdx).trim().toLowerCase();
    const rawVal = trimmed.slice(colonIdx + 1).trim();

    if (FORBIDDEN_CSS_PROPS.has(prop)) {
      throw new Error(
        `La propiedad CSS "${prop}" no es compatible con la exportación PDF vectorial.`,
      );
    }
    if (!ALLOWED_CSS_PROPS.has(prop)) {
      throw new Error(`Propiedad CSS no permitida: "${prop}".`);
    }
    // if (/url\s*\(/i.test(rawVal)) {
    //   throw new Error(`No se permiten URLs externas en CSS ("${prop}").`);
    // }
    if (
      prop === "display" &&
      !ALLOWED_DISPLAY_VALUES.has(rawVal.toLowerCase())
    ) {
      throw new Error(`Valor de display no soportado: "${rawVal}".`);
    }
    if (
      prop === "transform" &&
      /(rotate[XYZ]|translate3d|perspective)/i.test(rawVal)
    ) {
      throw new Error(`Solo se admiten transformaciones 2D en "transform".`);
    }
    if (prop === "font-family") {
      const cleaned = rawVal.replace(/['"]/g, "").split(",")[0].trim();
      if (!ALLOWED_FONTS.has(cleaned)) {
        throw new Error(
          `Fuente "${cleaned}" no disponible. Fuentes embebidas: ${[...ALLOWED_FONTS].join(", ")}.`,
        );
      }
      result.fontFamily = cleaned;
      continue;
    }

    if (prop === "background-image") {
      if (!DATA_BG_RE.test(rawVal)) {
        throw new Error(
          "background-image solo acepta url('data:image/png|jpeg|svg+xml;base64,...')",
        );
      }
      result[kebabToCamel(prop)] = rawVal.replace(/\s+(?=[^']*['"]?\)$)/g, "");
      continue; // o `return` si estás dentro de una función por propiedad
    }

    const normalized = normalizePhysicalUnits(rawVal);
    result[kebabToCamel(prop)] = normalized;
  }

  return result;
}

export function validateDataImageSrc(src: string): void {
  const valid =
    src.startsWith("data:image/png;base64,") ||
    src.startsWith("data:image/jpeg;base64,");
  if (!valid) {
    throw new Error(
      `<img> solo acepta imágenes embebidas en Base64 PNG o JPEG (data:image/png;base64,...).`,
    );
  }
}
