import { isTag, isText, type ChildNode } from 'domhandler';
import { parseDocument } from 'htmlparser2';

// Extraction séparée de la lecture des notes : htmlparser2 est déjà utilisé par l'app, et le vrai
// arbre HTML évite de détecter du texte dans une prose, un script ou la valeur d'un autre attribut.
const EDT_URL = /^(?:https:\/\/intranet\.iut-valence\.fr)?\/edt\/(\d+)\/?(?:[?#]|$)/i;
const ICS_URL = /^(?:https:\/\/intranet\.iut-valence\.fr)?\/ICS_ADE\/(\d+)\.ics\/?(?:[?#]|$)/i;
const SKIP = new Set(['script', 'style', 'svg', 'template', 'noscript']);

function textOf(node: ChildNode): string {
  if (isText(node)) return node.data;
  const children = (node as { children?: ChildNode[] }).children;
  return (children ?? []).map(textOf).join(' ');
}

const SPECIALIZED_ROOMS = /^(?:(?:edt|emploidutemps)(?:des)?)?salles?specialisees?$/;
const compactLabel = (label: string): string => label
  .normalize('NFD')
  .replace(/[̀-ͯ]/g, '')
  .toLowerCase()
  .replace(/[^a-z0-9]/g, '');

/** Reconnaît le libellé exact de l'agenda des salles, sans exclure une simple salle précise. */
function isSpecializedRoomsLink(node: ChildNode): boolean {
  if (!isTag(node)) return false;
  return [textOf(node), node.attribs['aria-label'] ?? '', node.attribs.title ?? '']
    .some((label) => SPECIALIZED_ROOMS.test(compactLabel(label)));
}

function collect(node: ChildNode, ids: string[], excludeSpecializedRooms: boolean): void {
  if (isTag(node)) {
    const name = node.name.toLowerCase();
    if (SKIP.has(name)) return; // contenu actif ou inerte : on n'en extrait aucun lien EDT
    const value = name === 'iframe'
      ? node.attribs.src
      : name === 'a' || name === 'area' || name === 'link'
      ? node.attribs.href
      : undefined;
    const url = value?.trim();
    const match = url?.match(EDT_URL) ?? url?.match(ICS_URL);
    if (match && !(excludeSpecializedRooms && isSpecializedRoomsLink(node))) ids.push(match[1]);
  }
  const children = (node as { children?: ChildNode[] }).children;
  for (const child of children ?? []) collect(child, ids, excludeSpecializedRooms);
}

/**
 * Identifiants ADE des liens d'une page intranet, dans l'ordre du document et sans doublon.
 * `excludeSpecializedRooms` écarte l'agenda des salles spécialisées d'après son libellé, jamais d'après son numéro.
 */
export function parseAdeLinks(html: string, options: { excludeSpecializedRooms?: boolean } = {}): string[] {
  const ids: string[] = [];
  const exclude = options.excludeSpecializedRooms === true;
  for (const child of parseDocument(html).children) collect(child, ids, exclude);
  return [...new Set(ids)];
}
