import { desktop } from './desktop';

// Données : stockage de la page (dossier de l'app sur ordinateur).
export const load = (key: string): string | null => localStorage.getItem(key);
export const save = (key: string, value: string): void => localStorage.setItem(key, value);
export const clear = (key: string): void => localStorage.removeItem(key);

// Jetons et mot de passe du webmail : coffre chiffré par le système sur ordinateur.
// Dans un simple navigateur (aperçu de développement uniquement), ils ne sont pas chiffrés.
const vault = desktop?.secret;
export const loadSecret = (key: string): string | null => (vault ? vault.get(key) : load(key));
export const saveSecret = (key: string, value: string): void => (vault ? vault.set(key, value) : save(key, value));
export const clearSecret = async (key: string): Promise<void> => (vault ? vault.clear(key) : clear(key));

// Pas de biométrie sur ordinateur.
export const canLock = (): boolean => false;
export const saveLocked = async (_key: string, _value: string): Promise<void> => {};
export const loadLocked = async (_key: string): Promise<string | null> => null;
export const clearLocked = async (_key: string): Promise<void> => {};
