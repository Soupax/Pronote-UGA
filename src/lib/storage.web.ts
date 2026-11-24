// Version navigateur, pour l'aperçu de développement uniquement (non chiffrée).
export const load = (key: string): string | null => localStorage.getItem(key);
export const save = (key: string, value: string): void => localStorage.setItem(key, value);
export const loadSecret = load;
export const saveSecret = save;
