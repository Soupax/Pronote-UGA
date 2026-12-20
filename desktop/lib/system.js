// @ts-check
'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { app, Menu, nativeImage, Notification, Tray } = require('electron');

const ICONS = path.join(__dirname, '..', 'icons');
const appIcon = () => nativeImage.createFromPath(path.join(ICONS, 'icon.png'));

// ——— Notifications ———

/** Gardées en mémoire : sous Windows, une notification oubliée ne réagit plus au clic. */
/** @type {Map<string, Notification>} */
const shown = new Map();

/**
 * @param {{ id: string, title: string, body: string, open?: string }} n
 * @param {(open?: string) => void} onClick
 */
function notify(n, onClick) {
  if (!Notification.isSupported()) return;
  const id = String(n.id).slice(0, 100);
  shown.get(id)?.close();
  const note = new Notification({ title: String(n.title).slice(0, 200), body: String(n.body).slice(0, 1000), icon: appIcon() });
  note.on('click', () => onClick(typeof n.open === 'string' ? n.open : undefined));
  note.on('close', () => {
    if (shown.get(id) === note) shown.delete(id);
  });
  shown.set(id, note);
  note.show();
}

// ——— Icône près de l'horloge ———

/** @type {Tray | null} */
let tray = null;

/**
 * Présente tant que l'app continue en arrière-plan.
 * @param {boolean} on
 * @param {{ show: () => void, quit: () => void }} actions
 */
function setTray(on, actions) {
  if (!on) {
    tray?.destroy();
    tray = null;
    return;
  }
  if (tray) return;
  tray = new Tray(nativeImage.createFromPath(path.join(ICONS, 'tray.png')));
  tray.setToolTip('Pronote UGA');
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Ouvrir Pronote UGA', click: actions.show },
    { type: 'separator' },
    { label: 'Quitter', click: actions.quit },
  ]));
  tray.on('click', actions.show);
}

// ——— Lancement à l'ouverture de session ———

/** Seulement pour l'app installée : un lancement de développement ne doit pas s'inscrire. */
const autostartAvailable = () => app.isPackaged && (process.platform === 'win32' || process.platform === 'linux');

const autostartFile = () =>
  path.join(process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config'), 'autostart', 'pronote-uga.desktop');

/** Argument d'une ligne Exec= (spécification freedesktop). */
const execArg = (/** @type {string} */ s) => `"${s.replace(/(["`$\\])/g, '\\$1').replace(/%/g, '%%')}"`;

/**
 * L'app démarre réduite près de l'horloge (option --hidden).
 * @param {boolean} on
 */
function setAutostart(on) {
  if (!autostartAvailable()) return;
  if (process.platform === 'win32') {
    app.setLoginItemSettings({ openAtLogin: on, path: process.execPath, args: ['--hidden'] });
    return;
  }
  const file = autostartFile();
  if (!on) {
    fs.rmSync(file, { force: true });
    return;
  }
  // AppImage : son propre chemin, qui peut changer si l'utilisateur la déplace (réécrit à chaque lancement).
  const exe = process.env.APPIMAGE || process.execPath;
  if (!path.isAbsolute(exe) || /[\r\n\0]/.test(exe)) return;
  // La valeur d'une clé .desktop protège aussi les barres obliques inverses.
  const exec = execArg(exe).replace(/\\/g, '\\\\');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, [
    '[Desktop Entry]',
    'Type=Application',
    'Name=Pronote UGA',
    `Exec=${exec} --hidden`,
    'Terminal=false',
    'X-GNOME-Autostart-enabled=true',
    '',
  ].join('\n'));
}

module.exports = { notify, setTray, setAutostart, autostartAvailable, appIcon };
