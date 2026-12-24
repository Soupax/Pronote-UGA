import { File } from 'expo-file-system';

export type CappedDownload = { file: File; bytes: number };

/**
 * Télécharge en interruptant le flux dès que le plafond est dépassé.
 * Le contrôle final de la taille reste nécessaire si le serveur ment sur sa longueur.
 */
export async function downloadCapped(
  url: string,
  destination: File,
  headers: Record<string, string> | undefined,
  maxBytes: number,
  tooLargeMessage: string,
  idempotent = false,
): Promise<CappedDownload> {
  const limit = Math.floor(maxBytes);
  if (!Number.isSafeInteger(limit) || limit <= 0) throw new Error('Limite de téléchargement invalide.');
  const controller = new AbortController();
  let limited = false;
  try {
    const file = await File.downloadFileAsync(url, destination, {
      headers,
      idempotent,
      signal: controller.signal,
      onProgress: ({ bytesWritten, totalBytes }) => {
        if (bytesWritten > limit || totalBytes > limit) {
          limited = true;
          controller.abort();
        }
      },
    });
    if (limited) throw new Error(tooLargeMessage);
    const bytes = file.info().size;
    if (bytes == null) throw new Error('Fichier illisible.');
    if (bytes > limit) throw new Error(tooLargeMessage);
    return { file, bytes };
  } catch (e) {
    if (limited) throw new Error(tooLargeMessage);
    throw e;
  }
}
