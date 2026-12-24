import { File } from 'expo-file-system';

import { newCacheDir } from './cache';
import { downloadCapped } from './download';
import { INLINE_IMAGE_TOO_LARGE, MAX_INLINE_IMAGE_BYTES } from './file-limits';
import { matrixImageMimeType, type ResolvedInlineImage } from './html-mail';

/**
 * Image inline d'un mail sur mobile : téléchargée avec la session du webmail (en-tête
 * Cookie, comme les pièces jointes) puis lue en base64 pour être inline en data: URL.
 * Le type MIME est validé, le flux est interrompu au plafond accordé et le dossier
 * temporaire est supprimé après lecture.
 */
export async function downloadInlineImage(
  url: string,
  headers: Record<string, string>,
  mimetype: string,
  part: string,
  maxBytes = MAX_INLINE_IMAGE_BYTES,
): Promise<ResolvedInlineImage> {
  const mime = matrixImageMimeType(mimetype);
  if (!mime) throw new Error('Type d’image non autorisé.');
  const dir = newCacheDir('mail');
  try {
    const name = `inline-${part.replace(/[^\w.-]/g, '_')}.img`;
    const limit = Math.min(MAX_INLINE_IMAGE_BYTES, maxBytes);
    const { file, bytes } = await downloadCapped(url, new File(dir, name), headers, limit, INLINE_IMAGE_TOO_LARGE);
    const base64 = await file.base64();
    return { src: `data:${mime};base64,${base64}`, bytes };
  } finally {
    try {
      dir.delete();
    } catch {
      // Le cache sera vidé au prochain passage.
    }
  }
}
