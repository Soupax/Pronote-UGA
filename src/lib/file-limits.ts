// Limites partagées par les fichiers natifs et web.
// Les valeurs réseau d'Electron dans desktop/lib/network.js doivent rester alignées.
export const MAX_INLINE_IMAGE_BYTES = 10 * 1024 * 1024;
export const MAX_INLINE_TOTAL_BYTES = 25 * 1024 * 1024;
export const MAX_DOWNLOAD_BYTES = 100 * 1024 * 1024;
export const MAX_UPLOAD_BYTES = 30 * 1024 * 1024;

export const INLINE_IMAGE_TOO_LARGE = 'Image trop volumineuse (10 Mo maximum).';
export const DOWNLOAD_TOO_LARGE = 'Fichier trop volumineux (100 Mo maximum).';
export const UPLOAD_TOO_LARGE = 'Fichier trop volumineux (30 Mo maximum).';
