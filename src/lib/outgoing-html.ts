import { Document, Element, Text, isTag, type ChildNode, type ParentNode } from 'domhandler';
import { DomUtils, ElementType, parseDocument } from 'htmlparser2';

/**
 * HTML destiné à un destinataire externe : contrairement à l'affichage local, il ne
 * bénéficie ni de la CSP de l'app ni d'une WebView sans JavaScript. On parse donc le
 * document, on décode les entités, puis on reconstruit une liste blanche de balises,
 * d'attributs, d'URL et de propriétés CSS. Les commentaires et les conteneurs actifs
 * sont supprimés avec tout leur contenu ; les balises inconnues inoffensives sont
 * simplement dépliées pour conserver leur texte.
 */

const DROP_CONTENT_TAGS = new Set([
  'script', 'style', 'svg', 'math', 'head', 'title', 'meta', 'link', 'base',
  'iframe', 'frame', 'frameset', 'object', 'embed', 'applet', 'template', 'noscript',
  'form', 'input', 'button', 'textarea', 'select', 'optgroup', 'option',
  'video', 'audio', 'source', 'track', 'canvas', 'xml',
]);

const ALLOWED_TAGS = new Set([
  'div', 'span', 'p', 'br', 'hr', 'wbr',
  'b', 'strong', 'i', 'em', 'u', 's', 'strike', 'del', 'ins', 'sub', 'sup',
  'small', 'big', 'mark', 'font', 'center',
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'ul', 'ol', 'li', 'dl', 'dt', 'dd', 'blockquote', 'q', 'pre', 'code',
  'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td', 'caption', 'colgroup', 'col',
  'a', 'img', 'figure', 'figcaption',
  'section', 'article', 'header', 'footer', 'main', 'aside',
]);

const GLOBAL_ATTRIBUTES = new Set(['style', 'title', 'dir', 'lang', 'align', 'valign']);
const TAG_ATTRIBUTES: Record<string, ReadonlySet<string>> = {
  a: new Set(['href']),
  img: new Set(['src', 'alt', 'width', 'height', 'border', 'hspace', 'vspace']),
  font: new Set(['face', 'size', 'color']),
  blockquote: new Set(['cite']),
  q: new Set(['cite']),
  table: new Set(['width', 'border', 'cellpadding', 'cellspacing', 'bgcolor', 'summary']),
  tr: new Set(['bgcolor']),
  td: new Set(['width', 'height', 'colspan', 'rowspan', 'bgcolor', 'nowrap']),
  th: new Set(['width', 'height', 'colspan', 'rowspan', 'bgcolor', 'nowrap', 'scope']),
  col: new Set(['width', 'span']),
  colgroup: new Set(['width', 'span']),
  ol: new Set(['start', 'type']),
  ul: new Set(['type']),
  li: new Set(['value', 'type']),
  hr: new Set(['width', 'size', 'noshade']),
};

const CSS_PROPERTIES = new Set([
  'color', 'background-color',
  'font-family', 'font-size', 'font-style', 'font-weight', 'line-height', 'letter-spacing',
  'text-align', 'text-decoration', 'text-transform', 'text-indent', 'vertical-align',
  'white-space', 'word-break', 'overflow-wrap',
  'margin', 'margin-top', 'margin-right', 'margin-bottom', 'margin-left',
  'padding', 'padding-top', 'padding-right', 'padding-bottom', 'padding-left',
  'border', 'border-top', 'border-right', 'border-bottom', 'border-left',
  'border-color', 'border-style', 'border-width', 'border-collapse', 'border-spacing',
  'width', 'height', 'min-width', 'max-width', 'min-height', 'max-height',
  'display', 'float', 'clear', 'table-layout', 'caption-side', 'list-style-type',
]);

const hasControl = (value: string) => /[\u0000-\u001f\u007f-\u009f]/.test(value);

/** Identifiant MIME canonique, sans « cid: » ni chevrons. */
export function normalizeContentId(value: string): string {
  const cid = value.trim().replace(/^cid:/i, '').replace(/^<|>$/g, '').trim();
  return cid && cid.length <= 256 && !/[\s<>\\]/.test(cid) && !/[^\x21-\x7e]/.test(cid) ? cid : '';
}

/** HTTP(S) explicite ou adresse mailto simple ; aucune URL relative ou obscurcie. */
function safeLink(value: string, mailto = false): string | null {
  const url = value.trim();
  if (!url || url.length > 2048 || hasControl(url) || /\s/.test(url) || /[\\<>"']/.test(url)) return null;
  if (mailto && /^mailto:[^\s@?]+@[^\s@?]+$/i.test(url)) return url;
  const match = /^https?:\/\/([^\/?#]+)/i.exec(url);
  // Pas d'identifiants dans l'URL : ils rendent surtout le libellé trompeur.
  return match?.[1] && !match[1].includes('@') ? url : null;
}

function safeImageSource(value: string, allowedCids: ReadonlySet<string>): string | null {
  if (/^cid:/i.test(value.trim())) {
    const cid = normalizeContentId(value);
    return cid && allowedCids.has(cid) ? `cid:${cid}` : null;
  }
  return safeLink(value);
}

function safeCssValue(value: string): boolean {
  return value.length > 0 && value.length <= 512
    && !hasControl(value)
    && !/[\\<>]/.test(value)
    && !value.includes('/*') && !value.includes('*/')
    && !/(?:url|expression|image-set|var|attr)\s*\(|javascript|vbscript|-moz-binding|behavior\s*:|@import/i.test(value);
}

/** Conserve uniquement des déclarations CSS passives, sans URL ni position de superposition. */
function safeStyle(value: string): string {
  const declarations: string[] = [];
  for (const declaration of value.split(';')) {
    const colon = declaration.indexOf(':');
    if (colon <= 0) continue;
    const property = declaration.slice(0, colon).trim().toLowerCase();
    const val = declaration.slice(colon + 1).trim();
    if (/^[a-z-]+$/.test(property) && CSS_PROPERTIES.has(property) && safeCssValue(val)) {
      declarations.push(`${property}:${val}`);
    }
  }
  return declarations.join(';');
}

function safeAttribute(name: string, value: string, allowedCids: ReadonlySet<string>): string | null {
  const val = value.trim();
  if (name === 'style') {
    const style = safeStyle(val);
    return style || null;
  }
  if (name === 'href') return safeLink(val, true);
  if (name === 'src') return safeImageSource(val, allowedCids);
  if (name === 'cite') return safeLink(val);
  if (name === 'dir') return /^(?:ltr|rtl|auto)$/i.test(val) ? val.toLowerCase() : null;
  if (name === 'lang') return /^[a-z0-9-]{1,32}$/i.test(val) ? val : null;
  if (name === 'align') return /^(?:left|right|center|justify|char)$/i.test(val) ? val.toLowerCase() : null;
  if (name === 'valign') return /^(?:top|middle|bottom|baseline)$/i.test(val) ? val.toLowerCase() : null;
  const max = name === 'alt' || name === 'summary' ? 2048 : name === 'title' ? 512 : 256;
  if (!val || val.length > max || hasControl(val) || /[\\<>]/.test(val)) return null;
  if (/(?:url|expression)\s*\(|javascript|vbscript|-moz-binding|behavior\s*:/i.test(val)) return null;
  return val;
}

function cleanAttributes(tag: string, attribs: Record<string, string>, allowedCids: ReadonlySet<string>) {
  const clean: Record<string, string> = {};
  const allowed = TAG_ATTRIBUTES[tag];
  for (const [rawName, value] of Object.entries(attribs)) {
    const name = rawName.toLowerCase();
    if (!GLOBAL_ATTRIBUTES.has(name) && !allowed?.has(name)) continue;
    const safe = safeAttribute(name, value, allowedCids);
    if (safe !== null) clean[name] = safe;
  }
  // Choix utilisateur pour les citations : réactiver les images défangues par Zimbra.
  // Un cid: doit être rattaché ; une URL distante doit passer la validation HTTP(S).
  // Le chargement par le destinataire peut révéler un pixel de suivi (voir AGENTS.md).
  if (tag === 'img' && !clean.src && attribs.dfsrc) {
    const src = safeImageSource(attribs.dfsrc, allowedCids);
    if (src) clean.src = src;
  }
  return clean;
}

function cleanChildren(parent: ParentNode, allowedCids: ReadonlySet<string>): ChildNode[] {
  const clean: ChildNode[] = [];
  for (const child of parent.children) {
    if (child.type === ElementType.Text) {
      clean.push(new Text(child.data));
      continue;
    }
    if (!isTag(child)) continue; // commentaires, doctype, directives et CDATA
    const tag = child.name.toLowerCase();
    if (DROP_CONTENT_TAGS.has(tag)) continue;
    const children = cleanChildren(child, allowedCids);
    if (ALLOWED_TAGS.has(tag)) {
      clean.push(new Element(tag, cleanAttributes(tag, child.attribs, allowedCids), children));
    } else {
      clean.push(...children);
    }
  }
  return clean;
}

export type OutgoingInlineImage = { cid: string; part: string; mimetype: string };

/** Seules les images matricielles peuvent être relayées en inline chez un tiers. */
export function outgoingImageMimeType(value: string): string {
  const mimetype = value.split(';', 1)[0].trim().toLowerCase();
  return /^image\/(?:png|jpe?g|gif|webp)$/.test(mimetype) ? mimetype : '';
}

export function validOutgoingInlineImage(image: OutgoingInlineImage): boolean {
  return Boolean(
    normalizeContentId(image.cid)
    && outgoingImageMimeType(image.mimetype)
    && /^[A-Za-z0-9._-]{1,128}$/.test(image.part),
  );
}

export function outgoingContentIds(images: OutgoingInlineImage[]): Set<string> {
  const cids = new Set<string>();
  for (const image of images) {
    if (!validOutgoingInlineImage(image)) continue;
    const cid = normalizeContentId(image.cid);
    if (cid) cids.add(cid);
  }
  return cids;
}

/**
 * Assainit le HTML qui sera envoyé à un tiers. Seuls les `cid:` présents dans
 * `allowedCids` survivent. À la demande de l'utilisateur, un `dfsrc` HTTP(S) est réactivé
 * après validation (risque de pixel de suivi assumé) ; `data:`, `srcset`, SVG/MathML,
 * styles de feuille, gestionnaires d'événements et URL relatives ou dangereuses sont retirés.
 */
export function sanitizeOutgoingHtml(html: string, allowedCids: ReadonlySet<string> = new Set()): string {
  const parsed = parseDocument(html, {
    decodeEntities: true,
    lowerCaseTags: true,
    lowerCaseAttributeNames: true,
  });
  return DomUtils.getOuterHTML(new Document(cleanChildren(parsed, allowedCids)));
}
