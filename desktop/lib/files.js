// @ts-check
'use strict';
const crypto = require('node:crypto');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { app, shell } = require('electron');

/** Mêmes dossiers que sur le téléphone ; chaque fichier a son sous-dossier daté. */
const FOLDERS = ['moodle', 'mail', 'envoi'];

/** Dossier propre à l'utilisateur : /tmp est partagé entre les comptes sous Linux. */
function root() {
  if (process.platform === 'win32') return path.join(app.getPath('temp'), 'Pronote UGA');
  return path.join(process.env.XDG_CACHE_HOME || path.join(os.homedir(), '.cache'), 'pronote-uga');
}

/**
 * Programmes et raccourcis : ouverts d'un clic, ils s'exécuteraient. Le fichier est seulement montré
 * dans son dossier, pour qu'un mail piégé ne lance rien tout seul.
 */
const RISKY = new Set([
  'exe', 'com', 'scr', 'pif', 'bat', 'cmd', 'ps1', 'psm1', 'psd1', 'ps1xml', 'ps2', 'ps2xml', 'psc1', 'psc2', 'msh',
  'msh1', 'msh2', 'mshxml', 'msh1xml', 'msh2xml', 'vb', 'vbs', 'vbe', 'js', 'jse', 'mjs', 'wsf', 'wsh', 'wsc', 'ws',
  'hta', 'msi', 'msp', 'mst', 'msix', 'msixbundle', 'appx', 'appxbundle', 'appinstaller', 'application', 'appref-ms',
  'lnk', 'url', 'website', 'scf', 'reg', 'cpl', 'inf', 'ins', 'isp', 'dll', 'sys', 'drv', 'ocx', 'gadget', 'chm',
  'hlp', 'jar', 'jnlp', 'xbap', 'xll', 'settingcontent-ms', 'search-ms', 'searchconnector-ms', 'library-ms',
  'diagcab', 'theme', 'themepack', 'iso', 'img', 'vhd', 'vhdx', 'cab', 'sh', 'bash', 'zsh', 'csh', 'ksh', 'run',
  'bin', 'out', 'elf', 'appimage', 'flatpak', 'flatpakref', 'snap', 'deb', 'rpm', 'desktop', 'py', 'pyw', 'pyc', 'pyz', 'pyzw',
  'pl', 'rb', 'php', 'apk', 'app', 'command', 'workflow', 'action', 'pkg', 'dmg', 'crx', 'xpi',
  'docm', 'xlsm', 'pptm', 'dotm', 'xltm', 'potm', 'xlam', 'ppam', 'msc', 'sct', 'one', 'onetoc2', 'iqy', 'slk',
  'svg', 'html', 'htm', 'mht', 'mhtml',
]);

const extOf = (/** @type {string} */ name) => path.extname(name).slice(1).toLowerCase();

/** Nom de fichier sans dossier ni caractère refusé par Windows ou Linux (ni contrôle BiDi). */
function safeName(/** @type {unknown} */ input) {
  let name = String(input ?? '').normalize('NFC')
    .replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '')
    .replace(/[\\/:*?"<>|\u0000-\u001f\u007f]/g, '_')
    .replace(/^[.\s]+|[.\s]+$/g, '');
  const ext = path.extname(name).slice(0, 20);
  const base = name.slice(0, name.length - ext.length).slice(0, 120).replace(/[.\s]+$/, '');
  name = base ? base + ext : `fichier${ext}`;
  // Noms réservés par Windows, même suivis d'une extension.
  return /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(name) ? `_${name}` : name;
}

/** Sous-dossier neuf, lisible par l'utilisateur seul. */
async function newDir(/** @type {string} */ folder) {
  if (!FOLDERS.includes(folder)) throw new Error('dossier inconnu');
  const dir = path.join(root(), folder, `${Date.now()}-${crypto.randomBytes(4).toString('hex')}`);
  await fs.mkdir(dir, { recursive: true, mode: 0o700 });
  return dir;
}

/**
 * Enregistre puis ouvre le fichier avec l'application associée.
 * @param {string} folder
 * @param {unknown} name
 * @param {Buffer} data
 * @returns {Promise<'opened' | 'risky' | 'noapp'>}
 */
async function openDownloaded(folder, name, data) {
  const file = path.join(await newDir(folder), safeName(name));
  await fs.writeFile(file, data, { mode: 0o600 });
  // Marque « venu d'Internet » : Windows et Office gardent leurs protections (mode protégé…).
  if (process.platform === 'win32') await fs.writeFile(`${file}:Zone.Identifier`, '[ZoneTransfer]\r\nZoneId=3\r\n').catch(() => {});
  if (RISKY.has(extOf(file))) {
    shell.showItemInFolder(file);
    return 'risky';
  }
  if (await shell.openPath(file)) {
    shell.showItemInFolder(file);
    return 'noapp';
  }
  return 'opened';
}

/**
 * Supprime les fichiers plus vieux que `maxAge` ms (0 : tous). Ne lève jamais d'erreur.
 * @param {number} [maxAge]
 * @param {readonly string[]} [folders]
 */
async function purge(maxAge = 0, folders = FOLDERS) {
  for (const folder of folders.filter((f) => FOLDERS.includes(f))) {
    const dir = path.join(root(), folder);
    let entries;
    try {
      entries = await fs.readdir(dir);
    } catch {
      continue; // dossier absent
    }
    for (const entry of entries) {
      const born = Number(entry.match(/^(\d{13})-/)?.[1] ?? 0); // inconnu : considéré comme ancien
      if (maxAge && Date.now() - born < maxAge) continue;
      // Fichier encore ouvert sous Windows : nouvel essai au prochain passage.
      await fs.rm(path.join(dir, entry), { recursive: true, force: true }).catch(() => {});
    }
  }
}

module.exports = { FOLDERS, openDownloaded, purge, safeName, extOf, RISKY };
