import { dayKey, shortDay } from './dates';
import { outgoingContentIds, sanitizeOutgoingHtml } from './outgoing-html';
import type { Mail } from './zimbra';

/** Échappe le texte saisi avant de l'insérer dans une partie HTML. */
export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[char] ?? char);
}

const textToHtml = (value: string) => escapeHtml(value).replace(/\r\n|\r|\n/g, '<br>');
const sender = (m: Mail) => m.from?.p || m.from?.a || '';
const quoteDate = (m: Mail) => shortDay(dayKey(m.date));

/** Version texte de secours, identique à la citation utilisée jusqu'ici. */
export function buildReplyText(text: string, origin: Mail): string {
  const quote = origin.text.split('\n').map((line) => `> ${line}`).join('\n');
  return `${text}\n\nLe ${quoteDate(origin)}, ${sender(origin)} a écrit :\n${quote}`;
}

/**
 * Version HTML d'une réponse. Le HTML d'origine est assaini une première fois avant
 * insertion pour qu'il ne puisse pas fermer le blockquote ou le body de la réponse.
 * `draftBody` réassainit le fragment et ajoute l'unique document HTML ; les cid: sont résolus côté Zimbra par
 * rattachement des parties MIME, jamais par des data: URL. Un original sans HTML
 * conserve l'envoi texte actuel.
 */
export function buildReplyHtml(text: string, origin: Mail): string {
  if (!origin.html) return '';
  const allowedCids = outgoingContentIds(origin.inline);
  const quoted = sanitizeOutgoingHtml(origin.html, allowedCids);
  const author = escapeHtml(sender(origin));
  const date = escapeHtml(quoteDate(origin));
  return `<div>${textToHtml(text)}</div>`
    + `<p style="margin:16px 0 8px;color:#666666">Le ${date}, ${author} a écrit :</p>`
    + `<blockquote style="margin:0;padding-left:12px;border-left:2px solid #d0d0d0">${quoted}</blockquote>`;
}
