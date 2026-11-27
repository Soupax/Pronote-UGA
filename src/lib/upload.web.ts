import { desktop } from './desktop';
import { uploadRequest } from './mail';
import { readUpload } from './zimbra';

/** `file` : fichier choisi dans la page (navigateur et ordinateur). */
export type PickedFile = { uri: string; name: string; size?: number; mimeType?: string; file?: Blob };

/** Dépose le fichier sur le serveur de mail et renvoie son identifiant. */
export async function uploadFile(f: PickedFile): Promise<string> {
  if (!desktop) throw new Error("l'envoi de fichiers n'est disponible que dans l'app");
  const { url, headers } = await uploadRequest();
  let data: ArrayBuffer;
  try {
    const blob: Blob = f.file ?? (await fetch(f.uri).then((r) => r.blob()));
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
