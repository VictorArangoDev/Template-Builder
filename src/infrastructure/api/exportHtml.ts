import type { TNode } from '../../domain/document/types';

export type ExportPage = {
  id?: string;
  title?: string;
  slug?: string;
  nodes?: TNode[];
};

const CANVAS_PAGE_WIDTH = 816;
const CANVAS_PAGE_HEIGHT = 1056;
const NON_CSS_STYLE_KEYS = new Set(['tag']);

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function toKebabCase(key: string): string {
  return key.replace(/[A-Z]/g, (match) => `-${match.toLowerCase()}`);
}

function stylesToString(styles: Record<string, string> | undefined): string {
  if (!styles) return '';
  return Object.entries(styles)
    .filter(([key, value]) => {
      if (NON_CSS_STYLE_KEYS.has(key)) return false;
      return value !== undefined && value !== null && String(value).trim() !== '';
    })
    .map(([key, value]) => `${toKebabCase(key)}:${String(value).trim()}`)
    .join(';');
}

function nodeTag(node: TNode): 'div' | 'p' | 'h2' | 'img' | 'span' {
  switch (node.type) {
    case 'paragraph':
      return 'p';
    case 'heading':
      return 'h2';
    case 'image':
      return 'img';
    case 'variable':
      return 'span';
    case 'container':
    default:
      return 'div';
  }
}

function nodePositionStyle(node: TNode): string {
  const isBody = node.name?.toLowerCase() === 'body';
  if (isBody) {
    return 'position:relative;top:0;left:0;width:100%;min-height:100%;overflow:hidden;box-sizing:border-box;';
  }

  const x = node.x || 0;
  const y = node.y || 0;
  const clip =
    node.type === 'container'
      ? 'overflow:hidden;box-sizing:border-box;'
      : 'box-sizing:border-box;';

  return `position:absolute;top:0;left:0;transform:translate(${x}px,${y}px);${clip}`;
}

export function nodesToInnerHtml(nodes: TNode[]): string {
  return (nodes || []).map((n) => nodeToHtml(n)).join('');
}

export function nodeToHtml(node: TNode): string {
  const tag = nodeTag(node);
  const baseStyle = nodePositionStyle(node);
  const extraStyle = stylesToString(node.styles);
  const z = node.zIndex !== undefined ? `z-index:${node.zIndex};` : '';
  const styleAttr = [baseStyle, z, extraStyle].filter(Boolean).join('');
  const style = styleAttr ? ` style="${escapeHtml(styleAttr)}"` : '';

  const childrenHtml = node.children?.length
    ? node.children.map((c) => nodeToHtml(c)).join('')
    : '';

  if (tag === 'img') {
    const src = node.content || '';
    const alt = node.name || 'image';
    return `<img${style} src="${escapeHtml(src)}" alt="${escapeHtml(alt)}" />`;
  }

  if (tag === 'span') {
    const content = node.content || node.name || '';
    return `<span${style}>{${escapeHtml(content)}}</span>`;
  }

  const content = node.type === 'container' ? '' : node.content || '';
  return `<${tag}${style}>${escapeHtml(content)}${childrenHtml}</${tag}>`;
}

function documentShell(title: string, inner: string): string {
  return `<!doctype html>
<html lang="es">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(title)}</title>
    <style>
      * { box-sizing: border-box; }
      html, body {
        margin: 0;
        padding: 0;
        min-height: 100%;
        background: #f3f4f6;
      }
      body {
        font-family: ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, "Apple Color Emoji", "Segoe UI Emoji";
      }
      p { margin: 0; }
      h2 { margin: 0; }
      img { max-width: 100%; height: auto; display: block; }
      .page-root { width: 100%; padding: 24px 0; }
      .page-wrapper {
        position: relative;
        width: ${CANVAS_PAGE_WIDTH}px;
        min-height: ${CANVAS_PAGE_HEIGHT}px;
        max-width: 100%;
        margin: 0 auto 24px;
        background: #fff;
        overflow: hidden;
        box-shadow: 0 1px 3px rgba(15, 23, 42, 0.12);
      }
    </style>
  </head>
  <body>
    ${inner}
  </body>
</html>`;
}

export function buildExportHtmlDocument(nodes: TNode[], title: string = 'Export'): string {
  const inner = `<div class="page-root"><div class="page-wrapper">${nodesToInnerHtml(nodes)}</div></div>`;
  return documentShell(title, inner);
}

export function buildExportHtmlDocumentFromPages(
  pages: ExportPage[],
  title: string = 'Export'
): string {
  const safePages = Array.isArray(pages) ? pages : [];
  const inner = `<main id="document-root"><div class="page-root">${safePages
    .map((p, idx) => {
      const pageTitle = p?.title || `Page ${idx + 1}`;
      const pageSlug = p?.slug || `page-${idx + 1}`;
      const pageId = p?.id || pageSlug;
      const pageInner = nodesToInnerHtml((p?.nodes || []) as TNode[]);
      return `<!-- page:${escapeHtml(pageSlug)} -->
<div class="page-wrapper" data-page-id="${escapeHtml(pageId)}" data-page-slug="${escapeHtml(pageSlug)}" data-page-title="${escapeHtml(pageTitle)}">${pageInner}</div>`;
    })
    .join('\n')}</div></main>`;

  return documentShell(title, inner);
}
