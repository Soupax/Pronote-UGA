import type { Directory } from 'expo-file-system';

import { desktop } from './desktop';

// Fichiers ouverts depuis l'app pour ordinateur : effacés par Electron, comme sur le téléphone.
export type CacheFolder = 'moodle' | 'mail' | 'envoi';

/** Signature alignée sur le natif ; les téléchargements web passent directement par le pont Electron. */
export function newCacheDir(_folder: CacheFolder): Directory {
  throw new Error('Dossier temporaire disponible uniquement sur téléphone.');
}

/** Supprime les fichiers plus vieux que `maxAge` (0 : tous). Ne lève jamais d'erreur. */
export function purgeCache(maxAge = 0, folders?: CacheFolder[]): void {
  desktop?.purgeCache(maxAge, folders);
}
