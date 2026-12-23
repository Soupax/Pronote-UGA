import { File } from 'expo-file-system';

import { newCacheDir } from './cache';

/**
 * Image inline d'un mail sur mobile : téléchargée avec la session du webmail (en-tête
 * Cookie, comme les pièces jointes) puis lue en base64 pour être inline en data: URL
 * dans le HTML rendu. Le fichier reste en cache (purge existante) : `idempotent` évite
 * de le retélécharger à chaque ouverture.
 */
export async function downloadInlineImage(url: string, headers: Record<string, string>, mimetype: string, part: string): Promise<string> {
  const dir = newCacheDir('mail');
  const name = `inline-${part.replace(/[^\w.-]/g, '_')}.img`;
  const file = await File.downloadFileAsync(url, new File(dir, name), { idempotent: true, headers });
  const base64 = await file.base64();
  return `data:${mimetype};base64,${base64}`;
}
