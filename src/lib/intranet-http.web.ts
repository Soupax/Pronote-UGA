import { desktop } from './desktop';
import { CAS_HOST, IntranetSessionError } from './intranet';

// Ordinateur : la requête part d'Electron, avec la session de la fenêtre de connexion.

export const hostOf = (url: string) => url.match(/^https:\/\/([^/?#]+)/i)?.[1]?.toLowerCase() ?? '';

/** HTML de la page des notes. */
export async function fetchNotesPage(): Promise<string> {
  if (!desktop) throw new Error('disponible dans l’app pour téléphone ou ordinateur');
  const r = await desktop.intranet.notes();
  if (hostOf(r.url) === CAS_HOST) throw new IntranetSessionError();
  if (r.status < 200 || r.status >= 300) throw new Error(`erreur ${r.status} de l’intranet`);
  return r.body;
}

/** Ferme la session de l'université, puis efface les cookies. */
export async function logoutIntranet(): Promise<void> {
  await desktop?.intranet.logout();
}
