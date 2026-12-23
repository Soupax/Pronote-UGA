import { desktop } from './desktop';

/**
 * Image inline d'un mail sur ordinateur : le téléchargement passe par le pont Electron
 * (mode base64 de `fetch`, session du webmail validée côté main). Dans un simple
 * navigateur (aperçu de développement) le webmail ne fonctionne de toute façon pas.
 */
export async function downloadInlineImage(url: string, headers: Record<string, string>, mimetype: string, _part: string): Promise<string> {
  if (!desktop) throw new Error('webmail indisponible dans un simple navigateur');
  const r = await desktop.fetch({ url, headers, base64: true });
  if (r.status >= 400) throw new Error(`image refusée (${r.status})`);
  return `data:${mimetype};base64,${r.body}`;
}
