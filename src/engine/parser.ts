import {
  COMMENT_NODE,
  DOCUMENT_NODE,
  ELEMENT_NODE,
  TEXT_NODE,
  parse,
  type ElementNode,
  type Node,
  type TextNode,
} from "ultrahtml";
import {
  compileTemplateString,
  evalTemplateString,
  type CompiledTemplateString,
} from "./expression";
import {
  buildQrSatoriNode,
  parseQrAttributes,
  type QrOptions,
  type SatoriNode,
} from "./qrcode";
import {
  ALLOWED_SVG_TAGS,
  BLOCK_CONTAINER_TAGS,
  isAllowedAttr,
  isAllowedTag,
  normalizeSvgAttrName,
  parseAndValidateStyle,
  validateDataImageSrc,
} from "./whitelist";
import type { Diagnostic, EvalContext } from "../types/render";

export type CompiledNode =
  | { kind: "text"; tpl: CompiledTemplateString }
  | { kind: "qrcode"; opts: QrOptions; payloadTpl: CompiledTemplateString }
  | {
      kind: "element";
      tag: string;
      isSvg: boolean;
      attrs: Record<string, CompiledTemplateString>;
      children: CompiledNode[];
    };

export interface CompiledTemplate {
  nodes: CompiledNode[];
  referencedVariables: Set<string>;
  compileWarnings: Diagnostic[];
}

export function compileHtmlTemplate(html: string): CompiledTemplate {
  const root = parse(html);
  const referencedVariables = new Set<string>();
  const compileWarnings: Diagnostic[] = [];

  const nodes = compileChildren(
    root.children ?? [],
    referencedVariables,
    compileWarnings,
  );
  return { nodes, referencedVariables, compileWarnings };
}

function compileChildren(
  rawNodes: Node[],
  vars: Set<string>,
  warnings: Diagnostic[],
): CompiledNode[] {
  const out: CompiledNode[] = [];

  for (const node of rawNodes) {
    if (node.type === COMMENT_NODE) continue;

    if (node.type === TEXT_NODE) {
      const value = (node as TextNode).value;
      if (!value.trim()) continue;
      const tpl = compileTemplateString(value);
      tpl.variables.forEach((v) => vars.add(v));
      out.push({ kind: "text", tpl });
      continue;
    }

    if (node.type === ELEMENT_NODE) {
      out.push(compileElement(node as ElementNode, vars, warnings));
      continue;
    }

    if (node.type === DOCUMENT_NODE) {
      out.push(...compileChildren(node.children ?? [], vars, warnings));
    }
  }

  return out;
}

function compileElement(
  el: ElementNode,
  vars: Set<string>,
  warnings: Diagnostic[],
): CompiledNode {
  const tag = el.name.toLowerCase();
  if (!isAllowedTag(tag)) {
    throw new Error(`Etiqueta HTML no permitida: <${tag}>.`);
  }

  const rawAttrs: Record<string, string> = {};
  for (const [rawKey, rawVal] of Object.entries(el.attributes ?? {})) {
    const key = rawKey.toLowerCase();
    if (!isAllowedAttr(tag, key)) {
      throw new Error(`Atributo "${key}" no permitido en <${tag}>.`);
    }
    rawAttrs[key] = rawVal;
  }

  if (tag === "qrcode") {
    const childNodes = el.children ?? [];
    for (const ch of childNodes) {
      if (ch.type === ELEMENT_NODE) {
        throw new Error(
          "El componente <qrcode> solo admite texto plano o expresiones {{ ... }}.",
        );
      }
    }
    const rawText = childNodes
      .filter((ch) => ch.type === TEXT_NODE)
      .map((ch) => (ch as TextNode).value)
      .join("");

    const opts = parseQrAttributes(rawAttrs, warnings);
    const payloadTpl = compileTemplateString(rawText);
    payloadTpl.variables.forEach((v) => vars.add(v));
    return { kind: "qrcode", opts, payloadTpl };
  }

  const compiledAttrs: Record<string, CompiledTemplateString> = {};
  for (const [key, val] of Object.entries(rawAttrs)) {
    const tpl = compileTemplateString(val);
    tpl.variables.forEach((v) => vars.add(v));
    compiledAttrs[key] = tpl;
  }

  const children = compileChildren(el.children ?? [], vars, warnings);
  return {
    kind: "element",
    tag,
    isSvg: ALLOWED_SVG_TAGS.has(tag),
    attrs: compiledAttrs,
    children,
  };
}

export function materializeSatoriTree(
  compiled: CompiledTemplate,
  ctx: EvalContext,
  diagnostics?: Diagnostic[],
): SatoriNode {
  const rootChildren = compiled.nodes.map((n) =>
    materializeNode(n, ctx, diagnostics),
  );

  return {
    type: "div",
    props: {
      style: {
        width: "100%",
        height: "100%",
        maxWidth: "100%",
        maxHeight: "100%",
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
        boxSizing: "border-box",
        fontFamily: "Inter",
        color: "#000000",
        backgroundColor: "#ffffff",
      },
      children: rootChildren,
    },
  };
}

function materializeNode(
  node: CompiledNode,
  ctx: EvalContext,
  diagnostics?: Diagnostic[],
): SatoriNode | string {
  if (node.kind === "text") {
    return evalTemplateString(node.tpl, ctx);
  }

  if (node.kind === "qrcode") {
    const payload = evalTemplateString(node.payloadTpl, ctx);
    return buildQrSatoriNode(payload, node.opts, diagnostics);
  }

  const props: Record<string, unknown> = {};
  let style: Record<string, string | number> = {};

  for (const [key, tpl] of Object.entries(node.attrs)) {
    const val = evalTemplateString(tpl, ctx);
    if (key === "style") {
      style = parseAndValidateStyle(val);
    } else if (node.tag === "img" && key === "src") {
      validateDataImageSrc(val);
      props.src = val;
    } else {
      props[node.isSvg ? normalizeSvgAttrName(key) : key] = val;
    }
  }

  // Defaults seguros para evitar errores de Satori y desfases de margen de navegador
  if (!node.isSvg) {
    if (style.boxSizing === undefined) {
      style.boxSizing = "border-box";
    }
    if (BLOCK_CONTAINER_TAGS.has(node.tag)) {
      if (!style.display) {
        style.display = "flex";
        style.flexDirection = "column";
      }
      if (style.minWidth === undefined) style.minWidth = 0;
      if (style.minHeight === undefined) style.minHeight = 0;
      if (style.maxWidth === undefined) style.maxWidth = "100%";
    }
    if (
      /^(p|h[1-6]|blockquote)$/.test(node.tag) &&
      style.margin === undefined
    ) {
      style.margin = "0px";
    }
    props.style = style;
  } else if (Object.keys(style).length > 0) {
    props.style = style;
  }

  if (node.children.length > 0) {
    const materializedChildren = node.children.map((c) =>
      materializeNode(c, ctx, diagnostics),
    );
    props.children =
      materializedChildren.length === 1
        ? materializedChildren[0]
        : materializedChildren;
  }

  return { type: node.tag, props };
}
