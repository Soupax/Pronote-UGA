import { Platform } from 'react-native';

import type { Theme } from './types';

/** Réglages propres à l'app pour ordinateur. */
export type DesktopSettings = { background: boolean; autostart: boolean; autostartAvailable: boolean };

/** Fonctions offertes par l'app Windows et Linux (desktop/preload.js). */
export type Bridge = {
  version: string;
  platform: string;
  /** Coffre du système ; `encrypted` faux : rien n'est gardé après la fermeture. */
  secret: {
    encrypted: boolean;
    get(key: string): string | null;
    set(key: string, value: string): void;
    clear(key: string): Promise<void>;
  };
  fetch(req: { url: string; method?: string; headers?: Record<string, string>; body?: string; base64?: boolean; maxBytes?: number }): Promise<{ status: number; body: string; base64?: boolean }>;
  /** `risky` : programme montré dans son dossier sans être lancé ; `noapp` : aucune application pour l'ouvrir. */
  openFile(req: { folder: 'moodle' | 'mail'; name: string; url: string; headers?: Record<string, string> }): Promise<'opened' | 'risky' | 'noapp'>;
  upload(req: { url: string; headers: Record<string, string>; name: string; type?: string; data: ArrayBuffer }): Promise<{ status: number; body: string }>;
  purgeCache(maxAge: number, folders?: string[]): void;
  /** Adresse de retour contenant le jeton, ou null si la fenêtre a été fermée. */
  moodleLogin(url: string): Promise<string | null>;
  cancelMoodleLogin(): void;
  md5(value: string): Promise<string>;
  /** Intranet de l'IUT : connexion dans une fenêtre à part, puis pages avec cette session. */
  intranet: {
    /** true : connecté ; false : fenêtre fermée avant. `home` porte le lien EDT. */
    login(target?: 'notes' | 'home'): Promise<boolean>;
    cancel(): void;
    /** `url` : adresse finale, celle du CAS si la session a expiré. */
    notes(): Promise<{ status: number; url: string; body: string }>;
    home(): Promise<{ status: number; url: string; body: string }>;
    logout(): Promise<void>;
  };
  /** `open` : page de l'app à afficher au clic, par exemple « /mail ». */
  notify(n: { id: string; title: string; body: string; open?: string }): void;
  openExternal(url: string): void;
  /** Renvoie l'indice du bouton choisi. */
  dialog(d: { title: string; message?: string; buttons: string[]; cancelId?: number }): Promise<number>;
  setTheme(theme: Theme): void;
  getSettings(): Promise<DesktopSettings>;
  setSettings(patch: Partial<Pick<DesktopSettings, 'background' | 'autostart'>>): Promise<DesktopSettings>;
  /** `refresh` : F5 ou Ctrl+R ; `open` : clic sur une notification. */
  on(event: 'refresh' | 'open', callback: (arg?: string) => void): () => void;
};

/** Présent seulement dans l'app pour ordinateur ; absent sur le téléphone et dans un navigateur. */
export const desktop: Bridge | undefined = (globalThis as { pronote?: Bridge }).pronote;

/** Pour les textes : « ce téléphone » ou « cet ordinateur ». */
export const thisDevice = desktop ? 'cet ordinateur' : 'ce téléphone';

/** Pour les textes : « Appuie » sur le téléphone, « Clique » à la souris. */
export const press = Platform.OS === 'web' ? 'Clique' : 'Appuie';
