import { desktop } from './desktop';
import { INLINE_IMAGE_TOO_LARGE, MAX_INLINE_IMAGE_BYTES } from './file-limits';
import { matrixImageMimeType, type ResolvedInlineImage } from './html-mail';

/**
 * Image inline d'un mail sur ordinateur : le téléchargement passe par le pont Electron
 * (mode base64 de `fetch`, session du webmail validée côté main), avec le plafond
 * restant transmis à readCapped. Dans un simple navigateur, le webmail ne fonctionne pas.
 */
export async function downloadInlineImage(
  url: string,
  headers: Record<string, string>,
  mimetype: string,
  _part: string,
  maxBytes = MAX_INLINE_IMAGE_BYTES,
): Promise<ResolvedInlineImage> {
  const mime = matrixImageMimeType(mimetype);
  if (!mime) throw new Error('Type d’image non autorisé.');
  if (!desktop) throw new Error('webmail indisponible dans un simple navigateur');
  const limit = Math.min(MAX_INLINE_IMAGE_BYTES, Math.floor(maxBytes));
  if (!Number.isSafeInteger(limit) || limit <= 0) throw new Error(INLINE_IMAGE_TOO_LARGE);
  const r = await desktop.fetch({ url, headers, base64: true, maxBytes: limit });
  if (r.status >= 400) throw new Error(`image refusée (${r.status})`);
  if (r.body.length % 4 !== 0 || !/^[A-Za-z0-9+/]*={0,2}$/.test(r.body)) throw new Error('Image invalide.');
  const padding = r.body.endsWith('==') ? 2 : r.body.endsWith('=') ? 1 : 0;
  const bytes = (r.body.length * 3) / 4 - padding;
  if (bytes > limit) throw new Error(INLINE_IMAGE_TOO_LARGE);
  return { src: `data:${mime};base64,${r.body}`, bytes };
}
