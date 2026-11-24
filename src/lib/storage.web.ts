// Version navigateur, pour l'aperçu de développement uniquement (non chiffrée).
export const load = (key: string): string | null => localStorage.getItem(key);
export const save = (key: string, value: string): void => localStorage.setItem(key, value);
export const clear = (key: string): void => localStorage.removeItem(key);
export const loadSecret = load;
export const saveSecret = save;
export const clearSecret = async (key: string): Promise<void> => localStorage.removeItem(key);
export const canLock = (): boolean => false;
export const saveLocked = async (_key: string, _value: string): Promise<void> => {};
export const loadLocked = async (_key: string): Promise<string | null> => null;
export const clearLocked = async (_key: string): Promise<void> => {};
