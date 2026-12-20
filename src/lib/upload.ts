import { File, UploadType } from 'expo-file-system';

import { newCacheDir } from './cache';
import { uploadRequest } from './mail';
import { readUpload } from './zimbra';

export type PickedFile = { uri: string; name: string; size?: number; mimeType?: string; file?: Blob };

/** Dépose le fichier sur le serveur de mail et renvoie son identifiant. */
export async function uploadFile(f: PickedFile): Promise<string> {
  const { url, headers } = await uploadRequest();
  // Copie sous son vrai nom : c'est celui que verra le destinataire.
  const dir = newCacheDir('envoi');
  try {
    const copy = new File(dir, f.name.replace(/[\\/:*?"<>|\r\n]/g, '_').replace(/^\.+/, '') || 'fichier');
    try {
      await new File(f.uri).copy(copy);
    } catch {
      throw new Error('fichier illisible, choisis-le à nouveau');
    }
    let r;
    try {
      r = await copy.upload(url, {
        httpMethod: 'POST', uploadType: UploadType.MULTIPART, fieldName: 'file', mimeType: f.mimeType, headers,
      });
    } catch {
      // Message volontairement générique : l'erreur d'origine peut contenir la session.
      throw new Error('envoi du fichier impossible');
    }
    return readUpload(r.status === 413 ? '413' : r.body);
  } finally {
    try {
      dir.delete();
    } catch {
      // Le cache sera vidé par le système.
    }
  }
}
