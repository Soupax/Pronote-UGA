import { getDocumentAsync } from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';

const PREFIX = 'pronote-avatar-';

/** Supprime les anciennes photos de profil enregistrées dans le dossier permanent de l'app. */
function removeOldAvatars(keepName?: string) {
  try {
    for (const entry of Paths.document.list()) {
      if (entry.name.startsWith(PREFIX) && entry.name !== keepName) {
        try {
          entry.delete();
        } catch {
          // sans gravité
        }
      }
    }
  } catch {
    // dossier inaccessible
  }
}

/** Ouvre le sélecteur d'image et copie la photo dans le stockage permanent de l'app. Renvoie null si annulé. */
export async function pickAvatar(): Promise<string | null> {
  const res = await getDocumentAsync({ type: 'image/*', multiple: false, copyToCacheDirectory: true });
  if (res.canceled || !res.assets?.length) return null;
  const asset = res.assets[0];
  const ext = (asset.name.match(/\.([a-z0-9]{2,5})$/i)?.[1] ?? 'jpg').toLowerCase();
  const fileName = `${PREFIX}${Date.now()}.${ext}`;
  const dest = new File(Paths.document, fileName);
  try {
    await new File(asset.uri).copy(dest);
  } catch {
    throw new Error('Impossible d’enregistrer cette image.');
  }
  removeOldAvatars(fileName);
  return dest.uri;
}

/** Supprime le fichier local de la photo de profil. */
export function deleteAvatar(): void {
  removeOldAvatars();
}
