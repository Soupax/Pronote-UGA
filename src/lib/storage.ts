import * as SecureStore from 'expo-secure-store';
import Storage from 'expo-sqlite/kv-store';

export const load = (key: string): string | null => Storage.getItemSync(key);
export const save = (key: string, value: string): void => Storage.setItemSync(key, value);

// Les liens d'agenda peuvent contenir un jeton : stockage chiffré.
export const loadSecret = (key: string): string | null => SecureStore.getItem(key);
export const saveSecret = (key: string, value: string): void => SecureStore.setItem(key, value);
