// @ts-check
'use strict';
const { app } = require('electron');

/** Serveurs que l'app contacte, comme sur le téléphone. Tout le reste est bloqué. */
const HOSTS = Object.freeze({
  ade: 'intranet.iut-valence.fr',
  moodle: 'cours.univ-grenoble-alpes.fr',
  mail: 'webmail.etu.univ-grenoble-alpes.fr',
});

/** Développement uniquement : interface servie par Expo (voir desktop/README.md). */
const DEV_URL = app.isPackaged ? '' : (process.env.PRONOTE_DEV_URL ?? '').replace(/\/+$/, '');
const ORIGIN = DEV_URL ? new URL(DEV_URL).origin : 'app://pronote';
const START_URL = `${ORIGIN}/`;

/** Page de l'app elle-même. */
const isAppUrl = (/** @type {unknown} */ url) => typeof url === 'string' && url.startsWith(`${ORIGIN}/`);

/**
 * Adresse https vers l'un des serveurs autorisés, sans port ni identifiants.
 * @param {unknown} url
 * @param {readonly string[]} [hosts]
 */
function allowedUrl(url, hosts = Object.values(HOSTS)) {
  if (typeof url !== 'string') return false;
  let u;
  try {
    u = new URL(url);
  } catch {
    return false;
  }
  return u.protocol === 'https:' && !u.port && !u.username && !u.password && hosts.includes(u.hostname);
}

module.exports = { HOSTS, DEV_URL, ORIGIN, START_URL, isAppUrl, allowedUrl };
