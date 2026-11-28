import { Networking } from 'react-native';

import { CAS_HOST, CAS_LOGOUT, IntranetSessionError, NOTES_URL } from './intranet';

// Téléphone : la session de l'intranet est celle ouverte dans la page de connexion (cookies du système).
// Seules ces requêtes envoient des cookies : Moodle et le webmail les refusent (credentials: 'omit').

export const hostOf = (url: string) => url.match(/^https:\/\/([^/?#]+)/i)?.[1]?.toLowerCase() ?? '';

/** HTML de la page des notes. */
export async function fetchNotesPage(): Promise<string> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 20000);
  try {
    const r = await fetch(NOTES_URL, { credentials: 'include', signal: ctrl.signal, headers: { Accept: 'text/html' } });
    if (hostOf(r.url) === CAS_HOST) throw new IntranetSessionError();
    if (!r.ok) throw new Error(`erreur ${r.status} de l’intranet`);
    return await r.text();
  } catch (e) {
    if (ctrl.signal.aborted) throw new Error('l’intranet ne répond pas');
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

/** Ferme la session de l'université, puis efface les cookies. */
export async function logoutIntranet(): Promise<void> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 10000);
  await fetch(CAS_LOGOUT, { credentials: 'include', signal: ctrl.signal }).catch(() => {});
  clearTimeout(timer);
  await new Promise<void>((resolve) => Networking.clearCookies(() => resolve()));
}
