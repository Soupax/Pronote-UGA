// @ts-check
'use strict';
/**
 * Pont entre la page et Electron : une liste fermée de fonctions, rien de plus.
 * La page n'a accès ni à Node, ni au disque, ni au réseau en dehors de ces fonctions.
 */
const { contextBridge, ipcRenderer } = require('electron');

/** @type {{ version: string, platform: string, encrypted: boolean, secrets: Record<string, string> } | null} */
const boot = ipcRenderer.sendSync('boot');

/**
 * @param {string} channel
 * @param {...unknown} args
 */
async function call(channel, ...args) {
  const r = await ipcRenderer.invoke(channel, ...args);
  if (r && typeof r === 'object' && 'error' in r) throw new Error(String(r.error));
  return r?.value;
}

if (boot) {
  // Copie locale : la page lit ses secrets sans attendre, les écritures partent vers le coffre.
  const secrets = new Map(Object.entries(boot.secrets));
  const EVENTS = ['refresh', 'open'];

  contextBridge.exposeInMainWorld('pronote', {
    version: boot.version,
    platform: boot.platform,
    secret: {
      encrypted: boot.encrypted,
      get: (/** @type {string} */ key) => secrets.get(String(key)) ?? null,
      set: (/** @type {string} */ key, /** @type {string} */ value) => {
        secrets.set(String(key), String(value));
        ipcRenderer.send('secret:set', String(key), String(value));
      },
      clear: (/** @type {string} */ key) => {
        secrets.delete(String(key));
        return call('secret:clear', String(key));
      },
    },
    fetch: (/** @type {unknown} */ req) => call('http', req),
    openFile: (/** @type {unknown} */ req) => call('open-file', req),
    upload: (/** @type {unknown} */ req) => call('upload', req),
    purgeCache: (/** @type {number} */ maxAge, /** @type {string[] | undefined} */ folders) => ipcRenderer.send('purge', maxAge, folders),
    moodleLogin: (/** @type {string} */ url) => call('moodle-login', url),
    cancelMoodleLogin: () => ipcRenderer.send('moodle-cancel'),
    md5: (/** @type {string} */ value) => call('md5', value),
    intranet: {
      login: (/** @type {'notes' | 'home' | undefined} */ target) => call('intranet-login', target),
      cancel: () => ipcRenderer.send('intranet-cancel'),
      notes: () => call('intranet-notes'),
      home: () => call('intranet-home'),
      logout: () => call('intranet-logout'),
    },
    notify: (/** @type {unknown} */ n) => ipcRenderer.send('notify', n),
    openExternal: (/** @type {string} */ url) => ipcRenderer.send('open-external', url),
    dialog: (/** @type {unknown} */ d) => call('dialog', d),
    setTheme: (/** @type {string} */ theme) => ipcRenderer.send('theme', theme),
    getSettings: () => call('settings:get'),
    setSettings: (/** @type {unknown} */ patch) => call('settings:set', patch),
    on: (/** @type {string} */ event, /** @type {(arg?: string) => void} */ callback) => {
      if (!EVENTS.includes(event)) return () => {};
      /** @param {unknown} _e @param {string} [arg] */
      const listener = (_e, arg) => callback(arg);
      ipcRenderer.on(event, listener);
      return () => {
        ipcRenderer.removeListener(event, listener);
      };
    },
  });
}
