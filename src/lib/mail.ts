import { purgeCache } from './cache';
import { restoreMailImagesForDisplay } from './html-mail';
import { downloadInlineImage } from './mail-images';
import { canLock, clear, clearLocked, clearSecret, loadLocked, loadSecret, saveLocked, saveSecret } from './storage';
import {
  authenticate, draftBody, endSession, fullAccount, LoginError, MAIL_HOST, SessionError, soap, toMail, toSummary,
  type Draft, type Mail, type MailSummary, type Session,
} from './zimbra';

const NS = 'urn:zimbraMail';

// Sans « Rester connecté », la session ne vit qu'ici et disparaît à la fermeture de l'app.
let memory = { account: '', token: '', expires: 0 };

void clearSecret('mailPassword'); // ancienne version : mot de passe sans verrou biométrique

export const mailAccount = (): string => memory.account || (loadSecret('mailAccount') ?? '');
/** Compte gardé par « Rester connecté », ou ''. */
export const keptAccount = (): string => loadSecret('mailAccount') ?? '';
const mailToken = (): string => memory.token || (loadSecret('mailToken') ?? '');

/**
 * Que faire quand la session expire :
 * - `ask` : retaper le mot de passe (jamais enregistré) ;
 * - `lock` : le déverrouiller par biométrie ;
 * - `auto` : le garder chiffré, sans rien demander.
 */
export type Renewal = 'ask' | 'lock' | 'auto';

/** Fin de session, ou 0 si elle est inconnue. */
export const mailExpires = (): number => memory.expires || Number(loadSecret('mailExpires') ?? 0);
export const mailRenewal = (): Renewal => (loadSecret('mailRenewal') as Renewal | null) ?? 'ask';

function setSession(x: Session): void {
  if (memory.account) {
    memory = { ...memory, ...x };
    return;
  }
  saveSecret('mailToken', x.token);
  saveSecret('mailExpires', String(x.expires));
}

async function forget(): Promise<void> {
  memory = { account: '', token: '', expires: 0 };
  // Attendu : sinon un effacement tardif pourrait emporter la session suivante.
  await Promise.all(['mailAccount', 'mailToken', 'mailExpires', 'mailRenewal', 'mailPasswordAuto'].map(clearSecret));
  purgeCache(0, ['mail', 'envoi']);
  await clearLocked('mailPasswordLocked').catch(() => {});
}

/** `renewal` null : ne pas rester connecté. Renvoie le mode réellement appliqué. */
export async function mailLogin(user: string, password: string, renewal: Renewal | null): Promise<Renewal | null> {
  const account = fullAccount(user);
  const session = await authenticate(account, password);
  await forget();
  if (!renewal) {
    memory = { account, ...session };
    return null;
  }
  saveSecret('mailAccount', account);
  clear('mailSeen'); // autre session : les mails déjà reçus ne sont pas annoncés
  clear('mailExpired');
  setSession(session);
  let mode: Renewal = renewal;
  if (mode === 'lock') {
    // Biométrie refusée ou absente : session seule, jamais un mot de passe moins protégé que demandé.
    try {
      if (!canLock()) throw new Error('biométrie absente');
      await saveLocked('mailPasswordLocked', password);
    } catch {
      mode = 'ask';
    }
  } else if (mode === 'auto') saveSecret('mailPasswordAuto', password);
  saveSecret('mailRenewal', mode);
  return mode;
}

/** Renvoie false si le serveur n'a pas pu confirmer la fin de session. */
export async function mailLogout(): Promise<boolean> {
  const token = mailToken();
  let ended = true;
  try {
    if (token) await endSession(token);
  } catch (e) {
    ended = e instanceof SessionError; // déjà expirée : rien à fermer
  }
  await forget();
  return ended;
}

let renewing: Promise<string> | null = null;

/** Une seule tentative : un mot de passe refusé déconnecte, pour ne jamais bloquer le compte. */
function renew(): Promise<string> {
  renewing ??= (async () => {
    const account = mailAccount();
    let password: string | null = null;
    const mode = mailRenewal();
    if (account && !memory.account && mode === 'auto') password = loadSecret('mailPasswordAuto');
    // « mailPasswordLocked » peut venir d'une version sans choix enregistré.
    else if (account && !memory.account && mode === 'lock') {
      try {
        password = await loadLocked('mailPasswordLocked');
      } catch {
        throw new Error('déverrouillage annulé, tire vers le bas pour réessayer');
      }
    }
    if (!password) {
      await forget();
      throw new LoginError('session expirée');
    }
    try {
      const session = await authenticate(account, password);
      if (mailAccount() !== account) {
        // Déconnexion demandée pendant le renouvellement.
        await endSession(session.token).catch(() => {});
        throw new SessionError('session fermée');
      }
      setSession(session);
      return session.token;
    } catch (e) {
      if (e instanceof LoginError) await forget();
      throw e;
    }
  })().finally(() => {
    renewing = null;
  });
  return renewing;
}

async function request(name: string, body: object) {
  const token = mailToken() || (await renew());
  try {
    return await soap(name, NS, body, token);
  } catch (e) {
    if (!(e instanceof SessionError)) throw e;
    return soap(name, NS, body, await renew());
  }
}

export type Folder = 'inbox' | 'sent';

export async function listMail(folder: Folder, offset: number, unreadOnly = false): Promise<{ list: MailSummary[]; more: boolean }> {
  const r = await request('Search', {
    types: 'message',
    query: `in:${folder}${unreadOnly ? ' is:unread' : ''}`,
    sortBy: 'dateDesc', limit: 30, offset,
    ...(folder === 'sent' ? { recip: '1' } : {}),
  });
  return { list: (r.m ?? []).map((m: any) => toSummary(m, folder === 'sent')), more: !!r.more };
}

/** Derniers mails non lus, pour l'arrière-plan : ne demande jamais rien à l'utilisateur. */
export async function unreadInbox(): Promise<MailSummary[]> {
  const search = async (token: string) => {
    const r = await soap('Search', NS, { types: 'message', query: 'in:inbox is:unread', sortBy: 'dateDesc', limit: 20, offset: 0 }, token);
    return ((r.m ?? []) as any[]).map((m) => toSummary(m, false));
  };
  const token = loadSecret('mailToken');
  try {
    if (token) return await search(token);
  } catch (e) {
    if (!(e instanceof SessionError)) throw e;
  }
  if (mailRenewal() !== 'auto') throw new SessionError('session expirée'); // pas de biométrie en arrière-plan
  return search(await renew());
}

export async function readMail(id: string): Promise<Mail> {
  // html: 1 pour recevoir la version HTML (rendue assainie sans JavaScript) ; neuter: 1
  // demande à Zimbra d'assainir le HTML côté serveur (défense en profondeur).
  const r = await request('GetMsg', { m: { id, html: 1, read: 1, neuter: 1, needExp: 0 } });
  return toMail(r.m[0]);
}

/** HTML source adapté à l'affichage local, jamais à la construction d'un envoi. */
export function displayMailHtml(m: Mail): string {
  return restoreMailImagesForDisplay(m.html);
}

/**
 * HTML prêt à afficher : les références `cid:` des images inline sont remplacées par des
 * data: URL téléchargées avec la session du webmail. Une image illisible est laissée
 * telle quelle (icône cassée) sans faire échouer le mail.
 */
export async function resolveInlineImages(m: Mail): Promise<string> {
  let html = displayMailHtml(m);
  if (!html || m.inline.length === 0) return html;
  await Promise.all(m.inline.map(async (img) => {
    try {
      const { url, headers } = await attachmentRequest(m.id, img.part);
      const src = await downloadInlineImage(url, headers, img.mimetype, img.part);
      html = html.split(`cid:${img.cid}`).join(src).split(`cid:<${img.cid}>`).join(src);
    } catch {
      // image injoignable : on garde la référence cid:, le reste du mail s'affiche.
    }
  }));
  return html;
}

export const trashMail = (id: string) => request('MsgAction', { action: { id, op: 'trash' } });

export const sendMail = (d: Draft) => request('SendMsg', draftBody(mailAccount(), d));

/** Adresse d'une pièce jointe ; la session passe par un cookie, pas par l'adresse. */
export async function attachmentRequest(id: string, part: string) {
  await request('NoOp', {}); // rouvre la session si besoin
  return {
    url: `${MAIL_HOST}/service/home/~/?auth=co&id=${encodeURIComponent(id)}&part=${encodeURIComponent(part)}&disp=a`,
    headers: { Cookie: `ZM_AUTH_TOKEN=${mailToken()}` },
  };
}

/** Envoi d'une pièce jointe : renvoie l'adresse et la session à utiliser. */
export async function uploadRequest() {
  await request('NoOp', {}); // rouvre la session si besoin
  return {
    url: `${MAIL_HOST}/service/upload?fmt=raw,extended`,
    headers: { Cookie: `ZM_AUTH_TOKEN=${mailToken()}` },
  };
}
