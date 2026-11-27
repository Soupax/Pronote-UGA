// @ts-check
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { app } = require('electron');

/**
 * Écrit un fichier lisible par l'utilisateur seul, sans jamais laisser un fichier à moitié écrit.
 * @param {string} file
 * @param {string} text
 */
function writePrivate(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, text, { mode: 0o600 });
  fs.renameSync(tmp, file);
}

/**
 * Réglages propres à l'ordinateur ; ceux de l'app restent dans la page.
 * @typedef {{ x: number, y: number, width: number, height: number }} Bounds
 * @typedef {{
 *   background: boolean,
 *   autostart: boolean,
 *   theme: 'auto' | 'light' | 'dark',
 *   bounds?: Bounds,
 *   maximized?: boolean,
 *   hinted?: boolean,
 * }} Settings
 */

/** @type {Settings} */
const DEFAULTS = { background: false, autostart: false, theme: 'light' };

const file = () => path.join(app.getPath('userData'), 'desktop.json');

/** @type {Settings | null} */
let cache = null;

/** @returns {Settings} */
function get() {
  if (!cache) {
    try {
      cache = { ...DEFAULTS, ...JSON.parse(fs.readFileSync(file(), 'utf8')) };
    } catch {
      cache = { ...DEFAULTS };
    }
  }
  return /** @type {Settings} */ (cache);
}

/** @param {Partial<Settings>} patch */
function set(patch) {
  cache = { ...get(), ...patch };
  try {
    writePrivate(file(), JSON.stringify(cache, null, 2));
  } catch {
    // Disque plein ou en lecture seule : le réglage vaut pour cette session.
  }
  return cache;
}

module.exports = { get, set, writePrivate };
