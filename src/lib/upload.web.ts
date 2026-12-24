import { desktop } from './desktop';
import { MAX_UPLOAD_BYTES, UPLOAD_TOO_LARGE } from './file-limits';
import { uploadRequest } from './mail';
import { readUpload } from './zimbra';

/** `file` : fichier choisi dans la page (navigateur et ordinateur). */
export type PickedFile = { uri: string; name: string; size?: number; mimeType?: string; file?: Blob };

/** Dépose le fichier sur le serveur de mail et renvoie son identifiant. */
export async function uploadFile(f: PickedFile): Promise<string> {
  if (!desktop) throw new Error("l'envoi de fichiers n'est disponible que dans l'app");
  if (f.size !== undefined && f.size > MAX_UPLOAD_BYTES) throw new Error(UPLOAD_TOO_LARGE);
  const { url, headers } = await uploadRequest();
  let blob: Blob;
  try {
    blob = f.file ?? (await fetch(f.uri).then((r) => r.blob()));
  } catch {
    throw new Error('fichier illisible, choisis-le à nouveau');
  }
  // Refuse avant arrayBuffer : un gros fichier ne doit pas être copié en mémoire pour rien.
  if (blob.size > MAX_UPLOAD_BYTES) throw new Error(UPLOAD_TOO_LARGE);
  let data: ArrayBuffer;
  try {
    data = await blob.arrayBuffer();
  } catch {
    throw new Error('fichier illisible, choisis-le à nouveau');
  }
  let r: { status: number; body: string };
  try {
    r = await desktop.upload({ url, headers, name: f.name, type: f.mimeType, data });
  } catch {
    // Message volontairement générique : l'erreur d'origine peut contenir la session.
    throw new Error('envoi du fichier impossible');
  }
  return readUpload(r.status === 413 ? '413' : r.body);
}
