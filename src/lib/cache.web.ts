export type CacheFolder = 'moodle' | 'mail' | 'envoi';
export function purgeCache(_maxAge = 0, _folders?: CacheFolder[]): void {}
