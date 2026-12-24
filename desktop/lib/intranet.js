// @ts-check
'use strict';
const { app, BrowserWindow, session } = require('electron');

const { allowedUrl, hostOf, openExternalUrl } = require('./config');
const { netMessage, readText } = require('./network');

/** Notes de l'intranet de l'IUT, après connexion par le CAS de l'université. */
const INTRANET = 'intranet.iut-valence.fr';
const CAS = 'authentification.univ-grenoble-alpes.fr';
const HOSTS = [INTRANET, CAS];
const HOME = `https://${INTRANET}/`;
const NOTES = `https://${INTRANET}/notes/`;
const LOGOUT = `https://${CAS}/cas/logout`;

/** @type {Electron.Session | null} */
let ses = null;
/** Redirections suivies par chaque requête de l'app en cours : `fetch` ne donne pas l'adresse finale. */
/** @type {Set<string[]>} */
const following = new Set();

/**
 * Session de l'intranet. Les requêtes de l'app ne peuvent joindre que l'intranet et le CAS ; la fenêtre
 * de connexion charge ce que la page de l'université demande (authentification renforcée…), en https.
 * Session en mémoire seulement : rien n'est écrit sur le disque, et elle est vidée après chaque import.
 */
function intranetSession() {
  if (!ses) {
    ses = session.fromPartition('intranet', { cache: false });
    ses.webRequest.onBeforeRequest((details, callback) => {
      const fromWindow = details.webContentsId !== undefined;
      callback({ cancel: fromWindow ? !/^(https|wss|data|blob):/i.test(details.url) : !allowedUrl(details.url, HOSTS) });
    });
    ses.webRequest.onBeforeRedirect((details) => {
      if (details.webContentsId !== undefined || details.url === LOGOUT) return; // fenêtre de connexion ou déconnexion
      for (const list of following) list.push(details.redirectURL);
    });
    ses.setPermissionRequestHandler((_wc, _permission, callback) => callback(false));
    ses.setPermissionCheckHandler(() => false);
  }
  return ses;
}

/** @type {{ win: BrowserWindow, promise: Promise<boolean>, finish: (ok: boolean) => void } | null} */
let current = null;

/**
 * Ouvre la page officielle de connexion. Aucun script n'est injecté : la fenêtre se ferme dès que
 * l'intranet est affiché. Renvoie false si l'utilisateur la ferme avant.
 * @param {BrowserWindow | null} parent
 * @param {'notes' | 'home'} [target]
 * @returns {Promise<boolean>}
 */
function login(parent, target = 'notes') {
  if (target !== 'notes' && target !== 'home') throw new Error('page intranet inconnue');
  if (current) {
    current.win.show();
    current.win.focus();
    return current.promise;
  }
  const win = new BrowserWindow({
    parent: parent ?? undefined,
    width: 560,
    height: 760,
    minWidth: 380,
    minHeight: 480,
    title: 'Connexion à l’intranet',
    autoHideMenuBar: true,
    show: false,
    webPreferences: { session: intranetSession(), sandbox: true, contextIsolation: true, nodeIntegration: false, spellcheck: false, devTools: !app.isPackaged },
  });

  /** @type {(ok: boolean) => void} */
  let finish = () => {};
  /** @type {Promise<boolean>} */
  const promise = new Promise((resolve) => {
    let done = false;
    finish = (ok) => {
      if (done) return;
      done = true;
      current = null;
      resolve(ok);
      if (!win.isDestroyed()) win.destroy();
    };
  });

  const wc = win.webContents;
  /** @param {Electron.Event} e @param {string} target */
  const guard = (e, target) => {
    if (!hostOf(target)) e.preventDefault(); // pages https valides sans identifiants seulement
  };
  wc.on('will-frame-navigate', (e) => guard(e, e.url));
  wc.on('will-redirect', (e) => guard(e, e.url));
  wc.setWindowOpenHandler(({ url: target }) => {
    openExternalUrl(target, true);
    return { action: 'deny' };
  });
  wc.on('will-attach-webview', (e) => e.preventDefault());
  win.on('page-title-updated', (e) => e.preventDefault());
  wc.on('did-navigate', (_e, target) => {
    // Retour sur l'intranet : la session est ouverte.
    if (hostOf(target) === INTRANET) return finish(true);
    if (!win.isDestroyed()) win.setTitle(`Connexion à l’intranet · ${hostOf(target)}`);
  });
  win.once('ready-to-show', () => win.show());
  win.on('closed', () => finish(false));

  current = { win, promise, finish };
  void win.loadURL(target === 'home' ? HOME : NOTES).catch(() => {});
  return promise;
}

const cancel = () => current?.finish(false);

/**
 * Page intranet avec la session ouverte : adresse finale, pour repérer une session expirée.
 * @param {string} url adresse fixe choisie par le processus principal
 */
async function page(url) {
  const s = intranetSession();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 30000);
  /** @type {string[]} */
  const followed = [];
  following.add(followed);
  try {
    const r = await s.fetch(url, { credentials: 'include', cache: 'no-store', signal: ctrl.signal });
    const body = await readText(r);
    return { status: r.status, url: followed.at(-1) ?? url, body };
  } catch (e) {
    throw new Error(netMessage(e));
  } finally {
    clearTimeout(timer);
    following.delete(followed);
  }
}

const notes = () => page(NOTES);
const home = () => page(HOME);

/** Ferme la session de l'université, puis efface les cookies. */
async function logout() {
  const s = intranetSession();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 10000);
  await s.fetch(LOGOUT, { credentials: 'include', signal: ctrl.signal }).then((r) => readText(r)).catch(() => {});
  clearTimeout(timer);
  await s.clearStorageData();
}

module.exports = { login, cancel, notes, home, logout };
