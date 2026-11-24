import { Directory, Paths } from 'expo-file-system';

// Tous les fichiers ouverts ou envoyés passent par ces dossiers, chacun dans un sous-dossier daté.
export type CacheFolder = 'moodle' | 'mail' | 'envoi';
const FOLDERS: CacheFolder[] = ['moodle', 'mail', 'envoi'];

export function newCacheDir(folder: CacheFolder): Directory {
  const dir = new Directory(Paths.cache, folder, `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
  dir.create({ intermediates: true, idempotent: true });
  return dir;
}

/** Supprime les fichiers plus vieux que `maxAge` (0 : tous). Ne lève jamais d'erreur. */
export function purgeCache(maxAge = 0, folders: CacheFolder[] = FOLDERS): void {
  for (const name of folders) {
    try {
      const root = new Directory(Paths.cache, name);
      if (!root.exists) continue;
      for (const entry of root.list()) {
        const born = Number(entry.name.match(/^(\d{13})-/)?.[1] ?? 0); // inconnu : considéré comme ancien
        if (maxAge && Date.now() - born < maxAge) continue;
        try {
          entry.delete();
        } catch {
          // Fichier occupé : nouvel essai au prochain passage.
        }
      }
    } catch {
      // Dossier inaccessible : rien à nettoyer.
    }
  }
}
