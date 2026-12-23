import { desktop } from './desktop';
import { hostOf, validateIntranetPageUrl } from './intranet';

// Ordinateur : la requête part d'Electron, avec la session de la fenêtre de connexion.

export { hostOf };

function readPage(r: { status: number; url: string; body: string }): string {
  validateIntranetPageUrl(r.url);
  if (r.status < 200 || r.status >= 300) throw new Error(`erreur ${r.status} de l’intranet`);
  return r.body;
}

/** HTML de l'accueil, qui porte le lien EDT après connexion. */
export async function fetchHomePage(): Promise<string> {
  if (!desktop) throw new Error('disponible dans l’app pour téléphone ou ordinateur');
  return readPage(await desktop.intranet.home());
}

/** HTML de la page des notes. */
export async function fetchNotesPage(): Promise<string> {
  if (!desktop) throw new Error('disponible dans l’app pour téléphone ou ordinateur');
  return readPage(await desktop.intranet.notes());
}

/** Ferme la session de l'université, puis efface les cookies. */
export async function logoutIntranet(): Promise<void> {
  await desktop?.intranet.logout();
}
