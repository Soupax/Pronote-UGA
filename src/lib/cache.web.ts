import { desktop } from './desktop';

// Fichiers ouverts depuis l'app pour ordinateur : effacés par Electron, comme sur le téléphone.
export type CacheFolder = 'moodle' | 'mail' | 'envoi';

/** Supprime les fichiers plus vieux que `maxAge` (0 : tous). Ne lève jamais d'erreur. */
export function purgeCache(maxAge = 0, folders?: CacheFolder[]): void {
  desktop?.purgeCache(maxAge, folders);
}
