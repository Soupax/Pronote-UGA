// @ts-check
'use strict';
const crypto = require('node:crypto');
const { app, BrowserWindow, session, shell } = require('electron');

const { HOSTS } = require('./config');

/** Page officielle de connexion de l'app mobile Moodle. */
const LAUNCH = `https://${HOSTS.moodle}/admin/tool/mobile/launch.php?`;
/** Adresse de retour qui contient le jeton. */
const isToken = (/** @type {string} */ url) => /^moodlemobile:\/\/token=/i.test(url);
const hostOf = (/** @type {string} */ url) => url.match(/^https:\/\/([^/?#]+)/i)?.[1] ?? '';

/** @type {{ win: BrowserWindow, promise: Promise<string | null>, finish: (url: string | null) => void } | null} */
let current = null;

/**
 * Ouvre la page de connexion dans une fenêtre à part, avec ses propres cookies, effacés à la fin.
 * Aucun script n'est injecté : seule l'adresse de retour est interceptée. Renvoie null si
 * l'utilisateur ferme la fenêtre.
 * @param {BrowserWindow | null} parent
 * @param {unknown} url
 * @returns {Promise<string | null>}
 */
function moodleLogin(parent, url) {
  if (typeof url !== 'string' || !url.startsWith(LAUNCH)) return Promise.reject(new Error('adresse de connexion invalide'));
  if (current) {
    current.win.show();
    current.win.focus();
    return current.promise;
  }
  const ses = session.fromPartition(`login-${crypto.randomUUID()}`, { cache: false }); // en mémoire seulement
  ses.setPermissionRequestHandler((_wc, _permission, callback) => callback(false));
  const win = new BrowserWindow({
    parent: parent ?? undefined,
    width: 560,
    height: 760,
    minWidth: 380,
    minHeight: 480,
    title: 'Connexion Moodle',
    autoHideMenuBar: true,
    show: false,
    webPreferences: { session: ses, sandbox: true, contextIsolation: true, nodeIntegration: false, spellcheck: false, devTools: !app.isPackaged },
  });

  /** @type {(url: string | null) => void} */
  let finish = () => {};
  /** @type {Promise<string | null>} */
  const promise = new Promise((resolve) => {
    let done = false;
    finish = (value) => {
      if (done) return;
      done = true;
      current = null;
      resolve(value);
      if (!win.isDestroyed()) win.destroy();
      void ses.clearStorageData().catch(() => {});
    };
  });

  // Filet de sécurité : l'adresse de retour n'est jamais confiée au système.
  ses.protocol.handle('moodlemobile', (req) => {
    if (isToken(req.url)) finish(req.url);
    return new Response(null, { status: 204 });
  });

  const wc = win.webContents;
  /** @param {Electron.Event} e @param {string} target */
  const guard = (e, target) => {
    if (isToken(target)) {
      e.preventDefault();
      finish(target);
    } else if (!/^https:\/\//i.test(target)) e.preventDefault(); // pages https seulement
  };
  wc.on('will-frame-navigate', (e) => guard(e, e.url));
  wc.on('will-redirect', (e) => guard(e, e.url));
  wc.on('did-fail-load', (_e, _code, _text, validatedUrl) => {
    if (isToken(validatedUrl)) finish(validatedUrl);
  });
  // Liens « mot de passe oublié »… : dans le navigateur habituel.
  wc.setWindowOpenHandler(({ url: target }) => {
    if (/^https:\/\//i.test(target)) void shell.openExternal(target);
    return { action: 'deny' };
  });
  wc.on('will-attach-webview', (e) => e.preventDefault());
  // Pas de barre d'adresse : le titre montre le site affiché.
  win.on('page-title-updated', (e) => e.preventDefault());
  wc.on('did-navigate', (_e, target) => {
    if (!win.isDestroyed()) win.setTitle(`Connexion Moodle · ${hostOf(target)}`);
  });
  win.once('ready-to-show', () => win.show());
  win.on('closed', () => finish(null));

  current = { win, promise, finish };
  // La redirection finale interrompt le chargement : ce rejet est attendu.
  void win.loadURL(url).catch(() => {});
  return promise;
}

const cancelLogin = () => current?.finish(null);

const md5 = (/** @type {unknown} */ text) => crypto.createHash('md5').update(String(text)).digest('hex');

module.exports = { moodleLogin, cancelLogin, md5 };
