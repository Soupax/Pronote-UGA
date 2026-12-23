import { Networking } from 'react-native';

import { CAS_LOGOUT, HOME_URL, hostOf, NOTES_URL, validateIntranetPageUrl } from './intranet';

// Téléphone : la session de l'intranet est celle ouverte dans la page de connexion (cookies du système).
// Seules ces requêtes envoient des cookies : Moodle et le webmail les refusent (credentials: 'omit').

export { hostOf };

async function fetchPage(url: string): Promise<string> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 20000);
  try {
    const r = await fetch(url, { credentials: 'include', signal: ctrl.signal, headers: { Accept: 'text/html' } });
    validateIntranetPageUrl(r.url);
    if (!r.ok) throw new Error(`erreur ${r.status} de l’intranet`);
    return await r.text();
  } catch (e) {
    if (ctrl.signal.aborted) throw new Error('l’intranet ne répond pas');
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

/** HTML de l'accueil, qui porte le lien EDT après connexion. */
export function fetchHomePage(): Promise<string> {
  return fetchPage(HOME_URL);
}

/** HTML de la page des notes. */
export function fetchNotesPage(): Promise<string> {
  return fetchPage(NOTES_URL);
}

/** Ferme la session de l'université, puis efface les cookies. */
export async function logoutIntranet(): Promise<void> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 10000);
  await fetch(CAS_LOGOUT, { credentials: 'include', signal: ctrl.signal }).catch(() => {});
  clearTimeout(timer);
  await new Promise<void>((resolve) => Networking.clearCookies(() => resolve()));
}
