// @ts-check
'use strict';
/**
 * Pronote UGA pour Windows et Linux.
 *
 * La fenêtre affiche la version web de l'app (dossier web/) et n'a accès à rien d'autre :
 * réseau, coffre, fichiers et notifications passent par ce processus, qui vérifie chaque demande.
 */
const fs = require('node:fs');
const path = require('node:path');
const {
  app, BrowserWindow, clipboard, dialog, ipcMain, Menu, nativeTheme, protocol, screen, session,
} = require('electron');

const { DEV_URL, ORIGIN, START_URL, isAppUrl, openExternalUrl } = require('./lib/config');
const files = require('./lib/files');
const intranet = require('./lib/intranet');
const { cancelLogin, md5, moodleLogin } = require('./lib/login');
const network = require('./lib/network');
const secrets = require('./lib/secrets');
const settings = require('./lib/settings');
const system = require('./lib/system');

const WEB = path.join(__dirname, 'web');
const BG = { light: '#ECEFF1', dark: '#141414' }; // fond de l'app, avant son affichage

// Développement : données à part, pour ne jamais toucher à celles de l'app installée.
if (!app.isPackaged) {
  app.setPath('userData', process.env.PRONOTE_USER_DATA || path.join(app.getPath('appData'), 'Pronote UGA (dev)'));
}
app.setAppUserModelId('fr.perso.pronoteuga'); // Windows : notifications rattachées à l'app

protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } },
]);

/** @type {BrowserWindow | null} */
let win = null;
let quitting = false;
const startHidden = process.argv.includes('--hidden');

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => show()); // relancer l'app ramène la fenêtre
  app.whenReady().then(start);
}

function start() {
  Menu.setApplicationMenu(null);
  serveApp();
  hardenSessions();
  secrets.init();
  const s = settings.get();
  applyTheme(s.theme);
  registerIpc();
  createWindow();
  system.setTray(s.background, { show, quit });
  if (s.autostart) {
    try {
      system.setAutostart(true); // chemin de l'app à jour
    } catch {
      // Dossier de démarrage inaccessible : sans gravité.
    }
  }
}

function show() {
  if (!win || win.isDestroyed()) {
    createWindow(true);
    return;
  }
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
}

function quit() {
  quitting = true;
  app.quit();
}

app.on('before-quit', () => {
  quitting = true;
});
app.on('window-all-closed', () => app.quit());

// ——— Fichiers de l'app (app://pronote/…) ———

const TYPES = /** @type {Record<string, string>} */ ({
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.map': 'application/json', '.txt': 'text/plain; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp',
  '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
  '.ttf': 'font/ttf', '.otf': 'font/otf', '.woff': 'font/woff', '.woff2': 'font/woff2',
});

/** La page ne charge que ses propres fichiers, sauf les images distantes des mails HTML
 *  (img-src https:, choix assumé — pixel de suivi possible, voir AGENTS.md) : aucun script
 *  ni autre contenu venu d'ailleurs. */
const CSP = [
  "default-src 'self'", "script-src 'self'", "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob: https:",
  "font-src 'self' data:", "connect-src 'self' blob: data:", "media-src 'self' blob:", "object-src 'none'",
  "base-uri 'none'", "form-action 'none'", "frame-ancestors 'none'", "frame-src 'none'", "worker-src 'none'",
].join('; ');

const notFound = () => new Response('Introuvable', { status: 404 });

function serveApp() {
  protocol.handle('app', async (req) => {
    const url = new URL(req.url);
    if (url.host !== 'pronote' || req.method !== 'GET') return notFound();
    let rel;
    try {
      rel = decodeURIComponent(url.pathname);
    } catch {
      return notFound();
    }
    let file = path.join(WEB, rel);
    if (file !== WEB && !file.startsWith(WEB + path.sep)) return notFound(); // hors du dossier de l'app
    let stat = null;
    try {
      stat = await fs.promises.stat(file);
    } catch {
      // absent
    }
    if (!stat?.isFile()) {
      if (path.extname(rel)) return notFound();
      file = path.join(WEB, 'index.html'); // pages de l'app : /edt, /mail…
    }
    const ext = path.extname(file).toLowerCase();
    /** @type {Record<string, string>} */
    const headers = { 'Content-Type': TYPES[ext] ?? 'application/octet-stream', 'X-Content-Type-Options': 'nosniff' };
    if (ext === '.html') headers['Content-Security-Policy'] = CSP;
    try {
      return new Response(await fs.promises.readFile(file), { headers });
    } catch {
      return notFound();
    }
  });
}

/** La page ne contacte aucun serveur elle-même : tout passe par network.js, qui filtre. */
function hardenSessions() {
  const ses = session.defaultSession;
  const devOrigins = DEV_URL ? [ORIGIN, ORIGIN.replace(/^http/, 'ws')] : [];
  ses.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'] }, (details, callback) => {
    const dev = devOrigins.some((o) => details.url.startsWith(`${o}/`));
    // Images https des mails HTML (choix assumé, documenté dans AGENTS.md) : seules les
    // images passent ; scripts, fetch, websockets et navigations restent bloqués.
    const mailImage = details.resourceType === 'image' && details.url.startsWith('https://');
    callback({ cancel: !(dev || mailImage) });
  });
  ses.setPermissionRequestHandler((_wc, permission, callback) => callback(permission === 'clipboard-sanitized-write'));
  ses.setPermissionCheckHandler((_wc, permission) => permission === 'clipboard-sanitized-write');
  // Correcteur du système sous Windows ; sous Linux il faudrait télécharger un dictionnaire.
  if (process.platform === 'win32') ses.setSpellCheckerLanguages(['fr']);
  else ses.setSpellCheckerEnabled(false);
  network.apiSession();
}

// ——— Thème ———

/** @param {'auto' | 'light' | 'dark'} theme */
function applyTheme(theme) {
  nativeTheme.themeSource = theme === 'auto' ? 'system' : theme; // boîtes de dialogue, barres de défilement
  win?.setBackgroundColor(nativeTheme.shouldUseDarkColors ? BG.dark : BG.light);
}

// ——— Fenêtre ———

/** Position enregistrée, si elle est encore sur un écran branché. */
function savedBounds() {
  const b = settings.get().bounds;
  if (!b || b.width < 380 || b.height < 520) return null;
  const visible = screen.getAllDisplays().some(({ workArea: a }) =>
    b.x < a.x + a.width - 80 && b.x + b.width > a.x + 80 && b.y >= a.y - 20 && b.y < a.y + a.height - 80);
  return visible ? b : null;
}

/** @param {boolean} [visible] fenêtre recréée à la demande : toujours affichée */
function createWindow(visible = false) {
  const s = settings.get();
  const w = new BrowserWindow({
    ...(savedBounds() ?? { width: 1240, height: 820 }),
    minWidth: 380,
    minHeight: 520,
    show: false,
    title: 'Pronote UGA',
    icon: system.appIcon(),
    backgroundColor: nativeTheme.shouldUseDarkColors ? BG.dark : BG.light,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: true,
      spellcheck: process.platform === 'win32',
      devTools: !app.isPackaged,
    },
  });
  win = w;
  const wc = w.webContents;

  w.once('ready-to-show', () => {
    if (s.maximized) w.maximize();
    // Lancé avec la session : l'app attend près de l'horloge.
    if (visible || !(startHidden && s.background)) w.show();
  });
  w.on('page-title-updated', (e) => e.preventDefault());

  /** @type {NodeJS.Timeout | undefined} */
  let timer;
  const saveBounds = () => {
    clearTimeout(timer);
    if (!w.isDestroyed() && !w.isMinimized() && !w.isFullScreen())
      settings.set({ bounds: w.getNormalBounds(), maximized: w.isMaximized() });
  };
  const later = () => {
    clearTimeout(timer);
    timer = setTimeout(saveBounds, 600);
  };
  w.on('resize', later);
  w.on('move', later);
  w.on('close', (e) => {
    saveBounds();
    if (quitting || !settings.get().background) return;
    // Fermer garde l'app en arrière-plan pour les notifications.
    e.preventDefault();
    w.hide();
    if (!settings.get().hinted) {
      settings.set({ hinted: true });
      system.notify({
        id: 'arriere-plan',
        title: 'Pronote UGA reste ouvert',
        body: 'Les notifications continuent. Pour quitter : clic droit sur l’icône près de l’horloge, ou Ctrl+Q.',
      }, () => show());
    }
  });
  // Windows : arrêt ou fermeture de session, la fenêtre ne doit pas être retenue en arrière-plan.
  w.on('session-end', () => {
    quitting = true;
  });
  w.on('closed', () => {
    if (win === w) win = null;
  });

  // Rien d'autre que l'app dans cette fenêtre ; les liens s'ouvrent dans le navigateur habituel.
  wc.on('will-navigate', (e) => {
    if (isAppUrl(e.url)) return;
    e.preventDefault();
    openExternal(e.url);
  });
  wc.setWindowOpenHandler(({ url }) => {
    openExternal(url);
    return { action: 'deny' };
  });
  wc.on('will-attach-webview', (e) => e.preventDefault());

  wc.on('before-input-event', (e, input) => {
    if (input.type !== 'keyDown') return;
    const mod = input.control || input.meta;
    const key = input.key.toLowerCase();
    const zoom = (/** @type {number} */ step) => wc.setZoomLevel(step ? Math.max(-3, Math.min(3, wc.getZoomLevel() + step)) : 0);
    if (input.key === 'F5' || (mod && key === 'r')) wc.send('refresh'); // actualise les données, sans recharger la page
    else if (mod && key === 'q') quit();
    else if (mod && key === 'w') w.close();
    else if (mod && (key === '+' || key === '=')) zoom(0.5);
    else if (mod && key === '-') zoom(-0.5);
    else if (mod && key === '0') zoom(0);
    else if (!app.isPackaged && mod && input.shift && key === 'i') wc.toggleDevTools();
    else return;
    e.preventDefault();
  });

  wc.on('context-menu', (_e, p) => {
    /** @type {Electron.MenuItemConstructorOptions[]} */
    const items = [];
    if (p.misspelledWord) {
      for (const word of p.dictionarySuggestions.slice(0, 5)) items.push({ label: word, click: () => wc.replaceMisspelling(word) });
      items.push({ label: 'Ajouter au dictionnaire', click: () => wc.session.addWordToSpellCheckerDictionary(p.misspelledWord) });
      items.push({ type: 'separator' });
    }
    if (/^https?:\/\//i.test(p.linkURL)) items.push({ label: 'Copier l’adresse du lien', click: () => clipboard.writeText(p.linkURL) }, { type: 'separator' });
    if (p.isEditable) {
      items.push(
        { label: 'Couper', role: 'cut', enabled: p.editFlags.canCut },
        { label: 'Copier', role: 'copy', enabled: p.editFlags.canCopy },
        { label: 'Coller', role: 'paste', enabled: p.editFlags.canPaste },
        { type: 'separator' },
        { label: 'Tout sélectionner', role: 'selectAll' },
      );
    } else if (p.selectionText.trim()) items.push({ label: 'Copier', role: 'copy' });
    while (items.at(-1)?.type === 'separator') items.pop();
    if (items.length) Menu.buildFromTemplate(items).popup({ window: w });
  });

  void w.loadURL(START_URL);
  return w;
}

/** Seulement des pages web, dans le navigateur de l'utilisateur. */
const openExternal = (/** @type {unknown} */ url) => openExternalUrl(url);

// ——— Demandes de la page ———

/** Seule la page de l'app, dans la fenêtre principale, est écoutée. */
function trusted(/** @type {Electron.IpcMainEvent | Electron.IpcMainInvokeEvent} */ e) {
  return !!win && !win.isDestroyed() && e.sender === win.webContents && e.senderFrame === win.webContents.mainFrame && isAppUrl(e.senderFrame?.url);
}

/**
 * Réponse { value } ou { error } : l'erreur arrive dans la page avec un message lisible.
 * @param {string} channel
 * @param {(...args: any[]) => unknown} fn
 */
function handle(channel, fn) {
  ipcMain.handle(channel, async (e, ...args) => {
    if (!trusted(e)) return { error: 'demande refusée' };
    try {
      return { value: await fn(...args) };
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'erreur' };
    }
  });
}

/**
 * @param {string} channel
 * @param {(...args: any[]) => unknown} fn
 */
function listen(channel, fn) {
  ipcMain.on(channel, (e, ...args) => {
    if (!trusted(e)) return;
    try {
      const r = fn(...args);
      if (r instanceof Promise) r.catch(() => {});
    } catch {
      // Demande mal formée : ignorée.
    }
  });
}

const text = (/** @type {unknown} */ v, max = 10000) => {
  if (typeof v !== 'string' || v.length > max) throw new Error('valeur invalide');
  return v;
};

const SECRET_KEYS = new Set([
  'moodleToken', 'moodleUrl', 'mailAccount', 'mailToken', 'mailExpires', 'mailRenewal', 'mailPasswordAuto', 'mailPassword',
]);
const secretKey = (/** @type {unknown} */ v) => {
  const k = text(v, 100);
  if (!SECRET_KEYS.has(k)) throw new Error('clé inconnue');
  return k;
};

function desktopSettings() {
  const s = settings.get();
  return { background: s.background, autostart: s.autostart, autostartAvailable: system.autostartAvailable() };
}

function registerIpc() {
  // Synchrone, une fois au chargement : la page lit ensuite ses secrets sans attendre.
  ipcMain.on('boot', (e) => {
    e.returnValue = trusted(e)
      ? { version: app.getVersion(), platform: process.platform, encrypted: secrets.isEncrypted(), secrets: secrets.all() }
      : null;
  });
  listen('secret:set', (key, value) => secrets.set(secretKey(key), text(value)));
  handle('secret:clear', (key) => secrets.clear(secretKey(key)));

  handle('http', (req) => network.http(req));
  handle('open-file', async (req) => {
    if (req?.folder !== 'moodle' && req?.folder !== 'mail') throw new Error('dossier inconnu');
    return files.openDownloaded(req.folder, req.name, await network.download(req));
  });
  handle('upload', (req) => network.upload(req));
  listen('purge', (maxAge, folders) => files.purge(Number(maxAge) || 0, Array.isArray(folders) ? folders : undefined));

  handle('moodle-login', (url) => moodleLogin(win, url));
  listen('moodle-cancel', () => cancelLogin());
  handle('md5', (value) => md5(text(value, 1000)));

  // Intranet : adresses fixées ici, la page ne choisit que « notes » ou « home ».
  handle('intranet-login', (target) => {
    if (target !== undefined && target !== 'notes' && target !== 'home') throw new Error('page intranet inconnue');
    return intranet.login(win, target);
  });
  listen('intranet-cancel', () => intranet.cancel());
  handle('intranet-notes', () => intranet.notes());
  handle('intranet-home', () => intranet.home());
  handle('intranet-logout', () => intranet.logout());

  listen('notify', (n) => system.notify({ id: text(n?.id, 100), title: text(n?.title, 500), body: text(n?.body, 5000), open: n?.open }, (open) => {
    show();
    // Seulement une page de l'app : /mail, /devoirs…
    if (open && /^\/[a-z]+(?:\/[a-z-]+)*$/.test(open)) win?.webContents.send('open', open);
  }));
  listen('open-external', (url) => openExternal(url));
  handle('dialog', async (d) => {
    /** @type {string[]} */
    const buttons = Array.isArray(d?.buttons) ? d.buttons.slice(0, 4).map((/** @type {unknown} */ b) => text(b, 100)) : [];
    /** @type {Electron.MessageBoxOptions} */
    const options = {
      type: buttons.length > 1 ? 'question' : 'info',
      title: 'Pronote UGA',
      message: text(d?.title ?? '', 500),
      detail: d?.message ? text(d.message, 2000) : undefined,
      buttons: buttons.length ? buttons : ['OK'],
      cancelId: Number.isInteger(d?.cancelId) ? d.cancelId : undefined,
      noLink: true,
    };
    const r = win ? await dialog.showMessageBox(win, options) : await dialog.showMessageBox(options);
    return r.response;
  });

  listen('theme', (theme) => {
    if (theme !== 'auto' && theme !== 'light' && theme !== 'dark') return;
    settings.set({ theme });
    applyTheme(theme);
  });
  handle('settings:get', () => desktopSettings());
  handle('settings:set', (patch) => {
    if (typeof patch?.background === 'boolean') {
      settings.set({ background: patch.background });
      system.setTray(patch.background, { show, quit });
    }
    if (typeof patch?.autostart === 'boolean' && system.autostartAvailable()) {
      system.setAutostart(patch.autostart);
      settings.set({ autostart: patch.autostart });
    }
    return desktopSettings();
  });
}
