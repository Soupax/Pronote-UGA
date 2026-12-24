// @ts-check
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { app, safeStorage } = require('electron');

const { writePrivate } = require('./settings');

/**
 * Jetons et mots de passe, chiffrés par le système : DPAPI sous Windows, KWallet ou le trousseau
 * GNOME sous Linux. Sans trousseau, rien n'est écrit : les connexions durent le temps de la session.
 */

const file = () => path.join(app.getPath('userData'), 'secrets.json');

/** @type {Map<string, string>} */
const values = new Map();
let encrypted = false;

/** À appeler une fois l'app prête. */
function init() {
  const backend = process.platform === 'linux' ? safeStorage.getSelectedStorageBackend() : 'system';
  encrypted = safeStorage.isEncryptionAvailable() && backend !== 'basic_text' && backend !== 'unknown';
  if (!encrypted) return;
  /** @type {unknown} */
  let stored;
  try {
    stored = JSON.parse(fs.readFileSync(file(), 'utf8'));
  } catch {
    return; // premier lancement ou JSON illisible
  }
  if (!stored || typeof stored !== 'object' || Array.isArray(stored)) return;
  for (const [key, value] of Object.entries(/** @type {Record<string, unknown>} */ (stored))) {
    if (typeof value !== 'string') continue;
    try {
      values.set(key, safeStorage.decryptString(Buffer.from(value, 'base64')));
    } catch {
      // Entrée invalide ou chiffrée par une autre session / un autre ordinateur : ignorée.
    }
  }
}

function persist() {
  if (!encrypted) return;
  /** @type {Record<string, string>} */
  const out = {};
  for (const [key, value] of values) out[key] = safeStorage.encryptString(value).toString('base64');
  writePrivate(file(), JSON.stringify(out));
}

const all = () => Object.fromEntries(values);

/** @param {string} key @param {string} value */
function set(key, value) {
  values.set(key, value);
  persist();
}

/** @param {string} key */
function clear(key) {
  if (!values.delete(key)) return;
  persist();
}

module.exports = { init, all, set, clear, isEncrypted: () => encrypted };
