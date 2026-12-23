import { http } from './http';
import { sanitizeMailHtml } from './html-mail';
import {
  normalizeContentId, outgoingContentIds, outgoingImageMimeType, sanitizeOutgoingHtml,
  validOutgoingInlineImage, type OutgoingInlineImage,
} from './outgoing-html';

export const MAIL_HOST = 'https://webmail.etu.univ-grenoble-alpes.fr';
export const MAIL_DOMAIN = 'etu.univ-grenoble-alpes.fr';

/** Jeton de session absent ou expiré : une reconnexion est nécessaire. */
export class SessionError extends Error {}
/** Identifiant ou mot de passe refusé. */
export class LoginError extends Error {}

type Json = Record<string, any>;

export async function soap(name: string, ns: string, body: Json, token?: string): Promise<Json> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 25000);
  let data: any;
  try {
    const r = await http(`${MAIL_HOST}/service/soap/${name}Request`, {
      method: 'POST',
      credentials: 'omit',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        Header: { context: { _jsns: 'urn:zimbra', format: { type: 'js' }, ...(token ? { authToken: token } : {}) } },
        Body: { [`${name}Request`]: { _jsns: ns, ...body } },
      }),
      signal: ctrl.signal,
    });
    data = await r.json().catch(() => {
      throw new Error(`réponse inattendue du serveur (${r.status})`);
    });
  } catch (e) {
    throw ctrl.signal.aborted ? new Error('le serveur de mail ne répond pas') : e;
  } finally {
    clearTimeout(timer);
  }
  const fault = data?.Body?.Fault;
  if (fault) {
    const code: string = fault.Detail?.Error?.Code ?? '';
    if (code === 'service.AUTH_REQUIRED' || code === 'service.AUTH_EXPIRED') throw new SessionError('session expirée');
    if (/^account\.(AUTH_FAILED|NO_SUCH_ACCOUNT|CHANGE_PASSWORD|ACCOUNT_INACTIVE|ACCOUNT_LOCKED|TWO_FACTOR_AUTH_REQUIRED)$/.test(code))
      throw new LoginError('identifiant ou mot de passe refusé');
    if (code === 'mail.SEND_ABORTED_ADDRESS_FAILURE' || code === 'mail.SEND_PARTIAL_ADDRESS_FAILURE')
      throw new Error('une adresse a été refusée par le serveur');
    throw new Error(fault.Reason?.Text ?? code);
  }
  return data.Body[`${name}Response`];
}

/** « prenom.nom » ou adresse complète. */
export const fullAccount = (input: string): string => {
  const s = input.trim().toLowerCase();
  return s.includes('@') ? s : `${s}@${MAIL_DOMAIN}`;
};

/** `expires` : fin de session annoncée par le serveur (0 si inconnue). */
export type Session = { token: string; expires: number };

export async function authenticate(account: string, password: string): Promise<Session> {
  const r = await soap('Auth', 'urn:zimbraAccount', {
    account: { by: 'name', _content: account },
    password: { _content: password },
  });
  if (r.twoFactorAuthRequired?._content) throw new LoginError('la double authentification Zimbra n’est pas gérée');
  const token = r.authToken?.[0]?._content;
  if (!token) throw new Error('le serveur n’a pas renvoyé de session');
  const lifetime = Number(r.lifetime);
  return { token, expires: lifetime > 0 ? Date.now() + lifetime : 0 };
}

/** Ferme la session côté serveur : le jeton devient inutilisable. */
export const endSession = (token: string) => soap('EndSession', 'urn:zimbraAccount', { logoff: true }, token);

export type Address = { a: string; p?: string; d?: string; t: string };
export type MailSummary = {
  id: string; subject: string; excerpt: string; date: number; unread: boolean; attachment: boolean; who: string;
};

const nameOf = (x?: Address) => x?.p || x?.d || x?.a || '(inconnu)';

export function toSummary(m: Json, sent: boolean): MailSummary {
  const people = ((m.e ?? []) as Address[]).filter((x) => x.t === (sent ? 't' : 'f'));
  const flags: string = m.f ?? '';
  return {
    id: m.id,
    subject: m.su || '(sans objet)',
    excerpt: m.fr ?? '',
    date: m.d,
    unread: flags.includes('u'),
    attachment: flags.includes('a'),
    who: sent ? people.map(nameOf).join(', ') || '(inconnu)' : nameOf(people[0]),
  };
}

export type Attachment = { part: string; filename: string; mimetype: string };
/** Image inline du corps (logo de signature…) : référencée en `cid:` dans le HTML. */
export type InlineImage = { cid: string; part: string; mimetype: string };
export type Mail = {
  id: string; mid: string; subject: string; date: number; from?: Address; replyTo?: Address; to: Address[];
  /** Texte brut de repli (toujours présent). */
  text: string;
  /** Version HTML assainie, vide si le mail n'a pas de partie HTML. Rendu sans JavaScript. */
  html: string;
  attachments: Attachment[];
  inline: InlineImage[];
};

const ENTITIES: Record<string, string> = {
  nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", eacute: 'é', egrave: 'è', ecirc: 'ê', agrave: 'à',
  acirc: 'â', ccedil: 'ç', ocirc: 'ô', ucirc: 'û', ugrave: 'ù', icirc: 'î', rsquo: '’', lsquo: '‘', laquo: '«',
  raquo: '»', hellip: '…', ndash: '–', mdash: '—', euro: '€', bull: '•',
};

/** Texte lisible à partir du HTML : ni script, ni image distante, et l'adresse réelle des liens reste visible. */
export function htmlToText(html: string): string {
  return html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(style|script|head|title)\b[\s\S]*?<\/\1\s*>/gi, '')
    .replace(/\s+/g, ' ')
    .replace(/<a\b[^>]*?href\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi, (_, href: string, label: string) => {
      const text = label.replace(/<[^>]*>/g, '').trim();
      if (!/^https?:/i.test(href)) return text;
      return !text ? '' : text === href ? ` ${href} ` : `${text} (${href})`;
    })
    .replace(/<li\b[^>]*>/gi, '\n• ')
    .replace(/<(br|\/p|\/div|\/tr|\/h[1-6]|\/ul|\/ol)\b[^>]*>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (all, e: string) => {
      if (e[0] !== '#') {
        const c = ENTITIES[e.toLowerCase()];
        return c ? (/^[A-Z][a-z]/.test(e) ? c.toUpperCase() : c) : all;
      }
      const n = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : Number(e.slice(1));
      return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '';
    })
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n[ \t]+/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function toMail(m: Json): Mail {
  let plain = '';
  let html = '';
  const attachments: Attachment[] = [];
  const inline: InlineImage[] = [];
  const walk = (p: Json) => {
    const content = typeof p.content === 'string' ? p.content : p.content?._content ?? '';
    // Images du corps (logos de signature) : référencées en cid: dans le HTML, résolues
    // en data: URL à l'affichage — et jamais listées comme pièces jointes (Apple Mail
    // joint aussi des PDF « inline », qui restent des pièces jointes).
    const decor = p.cd === 'inline' && p.ci && /^image\//i.test(p.ct ?? '');
    if (decor) inline.push({ cid: String(p.ci).replace(/^<|>$/g, ''), part: p.part, mimetype: p.ct ?? 'image/png' });
    else if (p.filename) attachments.push({ part: p.part, filename: p.filename, mimetype: p.ct ?? '' });
    else if (p.body && content) {
      if (p.ct === 'text/html') html += content;
      else plain += content;
    }
    for (const c of p.mp ?? []) walk(c);
  };
  for (const p of m.mp ?? []) walk(p);
  const people = (m.e ?? []) as Address[];
  return {
    id: m.id,
    mid: m.mid ?? '',
    subject: m.su || '(sans objet)',
    date: m.d,
    from: people.find((x) => x.t === 'f'),
    replyTo: people.find((x) => x.t === 'r'),
    to: people.filter((x) => x.t === 't' || x.t === 'c'),
    text: plain.trim() || htmlToText(html) || '(message vide)',
    html: sanitizeMailHtml(html),
    attachments,
    inline,
  };
}

/** Découpe « a@x.fr, b@y.fr ». Renvoie null si une adresse est invalide. */
export function parseRecipients(input: string): string[] | null {
  const list = input.split(/[,;\s]+/).filter(Boolean);
  return list.length && list.every((x) => /^[^@<>]+@[^@<>]+\.[^@<>.]+$/.test(x)) ? list : null;
}

export type Draft = {
  to: string[]; subject: string; text: string;
  /** Version HTML assainie à nouveau dans draftBody ; absente pour un envoi texte simple. */
  html?: string;
  /** Images inline du message cité, rattachées à ses parties MIME existantes. */
  inline?: OutgoingInlineImage[];
  aids?: string[]; reply?: { id: string; mid: string };
};

/** Réponse de l'envoi de fichier : « 200,'null',[{"aid":…}] ». */
export function readUpload(body: string): string {
  const status = Number(body.trim().match(/^\d+/)?.[0]);
  if (status === 413) throw new Error('fichier trop volumineux pour le serveur');
  if (status === 401) throw new SessionError('session expirée');
  const json = body.match(/\[[\s\S]*\]/)?.[0];
  let aid: unknown;
  try {
    aid = json && JSON.parse(json)[0]?.aid;
  } catch {
    // traité ci-dessous
  }
  if (status !== 200 || typeof aid !== 'string' || !aid) throw new Error('fichier refusé par le serveur');
  return aid;
}

export const draftBody = (from: string, d: Draft): Json => {
  const m: Json = {
    ...(d.reply ? { origid: d.reply.id, rt: 'r', ...(d.reply.mid ? { irt: { _content: d.reply.mid } } : {}) } : {}),
    e: [{ t: 'f', a: from }, ...d.to.map((a) => ({ t: 't', a }))],
    su: { _content: d.subject },
  };
  const plain = { ct: 'text/plain', content: { _content: d.text } };
  if (!d.html) {
    m.mp = [plain];
  } else {
    if (d.inline?.length && !d.reply) throw new Error('images inline sans message d’origine');
    const mid = d.reply ? String(d.reply.id) : '';
    if (d.inline?.length && !/^\d+$/.test(mid)) throw new Error('identifiant du message d’origine invalide');
    const inline = (d.inline ?? []).flatMap((image) => {
      if (!validOutgoingInlineImage(image)) return [];
      const cid = normalizeContentId(image.cid);
      const mimetype = outgoingImageMimeType(image.mimetype);
      return [{
        ct: mimetype, ci: cid, cd: 'inline',
        // Attache une partie du message original, sans télécharger ni exposer la session.
        attach: { mp: { mid, part: image.part } },
      }];
    });
    const fragment = sanitizeOutgoingHtml(d.html, outgoingContentIds(d.inline ?? []));
    const html = `<html><body style="margin:0;padding:0">${fragment}</body></html>`;
    const htmlPart = { ct: 'text/html', content: { _content: html } };
    const rich = inline.length ? { ct: 'multipart/related', mp: [htmlPart, ...inline] } : htmlPart;
    // RFC 1341 : les versions sont rangées de la moins à la plus riche.
    m.mp = [{ ct: 'multipart/alternative', mp: [plain, rich] }];
  }
  if (d.aids?.length) m.attach = { aid: d.aids.join(',') };
  return { m };
};
