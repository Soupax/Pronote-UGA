import * as SecureStore from 'expo-secure-store';
import Storage from 'expo-sqlite/kv-store';

export const load = (key: string): string | null => Storage.getItemSync(key);
export const save = (key: string, value: string): void => Storage.setItemSync(key, value);
export const clear = (key: string): void => void Storage.removeItemSync(key);

// Jetons et mot de passe du webmail : stockage chiffré par le système.
export const loadSecret = (key: string): string | null => SecureStore.getItem(key);
export const saveSecret = (key: string, value: string): void => SecureStore.setItem(key, value);
/** Si la suppression échoue, le secret est au moins remplacé par du vide. */
export const clearSecret = (key: string): Promise<void> =>
  SecureStore.deleteItemAsync(key).catch(() => SecureStore.setItem(key, ''));

// Secret verrouillé par empreinte ou visage : le système refuse de le déchiffrer sans l'utilisateur.
const LOCKED = { requireAuthentication: true, authenticationPrompt: 'Déverrouiller le webmail' };
export const canLock = (): boolean => SecureStore.canUseBiometricAuthentication();
export const saveLocked = (key: string, value: string): Promise<void> => SecureStore.setItemAsync(key, value, LOCKED);
export const loadLocked = (key: string): Promise<string | null> => SecureStore.getItemAsync(key, LOCKED);
export const clearLocked = (key: string): Promise<void> => SecureStore.deleteItemAsync(key, LOCKED);
