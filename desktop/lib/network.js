// @ts-check
'use strict';
const { session } = require('electron');

const { HOSTS, allowedUrl } = require('./config');

/** @type {Electron.Session | null} */
let api = null;

/**
 * Session réservée aux serveurs de l'IUT et de l'UGA : en mémoire, sans cookies gardés.
 * Toute requête vers un autre serveur, y compris après une redirection, est annulée.
 */
function apiSession() {
  if (!api) {
    api = session.fromPartition('api', { cache: false });
    api.webRequest.onBeforeRequest((details, callback) => callback({ cancel: !allowedUrl(details.url) }));
    api.setPermissionRequestHandler((_wc, _permission, callback) => callback(false));
    api.setPermissionCheckHandler(() => false);
  }
  return api;
}

/** Message lisible à partir d'une erreur de Chromium. */
function netMessage(/** @type {unknown} */ e) {
  const m = e instanceof Error ? e.message : String(e);
  if (/ERR_INTERNET_DISCONNECTED|ERR_NAME_NOT_RESOLVED|ERR_NAME_RESOLUTION_FAILED|ERR_NETWORK_CHANGED|ERR_ADDRESS_UNREACHABLE/.test(m))
    return 'pas de connexion internet';
  if (/ERR_CERT|ERR_SSL/.test(m)) return 'connexion non sécurisée refusée';
  if (/ERR_BLOCKED_BY_CLIENT/.test(m)) return 'adresse non autorisée';
  if (/abort/i.test(m)) return 'le serveur ne répond pas';
  return 'serveur injoignable';
}

/**
 * @template T
 * @param {string} url
 * @param {RequestInit} init
 * @param {readonly string[]} hosts
 * @param {(r: Response) => Promise<T>} read
 * @returns {Promise<T>}
 */
async function request(url, init, hosts, read) {
  if (!allowedUrl(url, hosts)) throw new Error('adresse non autorisée');
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 120000); // filet de sécurité : l'app a ses propres délais
  try {
    let r;
    try {
      r = await apiSession().fetch(url, { ...init, credentials: 'omit', cache: 'no-store', signal: ctrl.signal });
    } catch (e) {
      throw new Error(netMessage(e));
    }
    if (r.url && !allowedUrl(r.url, hosts)) throw new Error('adresse non autorisée');
    return await read(r);
  } catch (e) {
    ctrl.abort(); // Arrête aussi le corps si la lecture échoue avant sa propre annulation.
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Seule la session du webmail est transmise : jamais un cookie quelconque venu de la page.
 * @param {unknown} headers
 * @returns {Record<string, string>}
 */
function mailCookie(headers) {
  const value = headers && typeof headers === 'object' ? /** @type {Record<string, unknown>} */ (headers).Cookie : undefined;
  if (value === undefined) return {};
  if (typeof value !== 'string' || !/^ZM_AUTH_TOKEN=[\w.%+/=-]+$/.test(value)) throw new Error('session invalide');
  return { Cookie: value };
}

const ALL = Object.values(HOSTS);

const MAX_BODY = 25 * 1024 * 1024;
const MAX_TEXT = 25 * 1024 * 1024;
const MAX_UPLOAD = 30 * 1024 * 1024;
const MAX_DOWNLOAD = 100 * 1024 * 1024;
const MAX_INLINE = 10 * 1024 * 1024; // image inline d'un mail

/**
 * Requête de l'app (EDT, Moodle, webmail) : texte seulement, sauf si `base64: true`
 * (images inline des mails) — dans ce cas la session du webmail est validée par
 * mailCookie et la réponse binaire est renvoyée en base64, bornée par readCapped.
 * @param {{ url: string, method?: string, headers?: Record<string, string>, body?: string, base64?: boolean, maxBytes?: number }} req
 */
function http(req) {
  if (!req || typeof req !== 'object') throw new Error('requête invalide');
  if ('base64' in req && typeof req.base64 !== 'boolean') throw new Error('drapeau base64 invalide');
  const binary = req.base64 === true;
  if (req.maxBytes !== undefined && (!binary || !Number.isSafeInteger(req.maxBytes) || req.maxBytes <= 0 || req.maxBytes > MAX_INLINE))
    throw new Error('limite de téléchargement invalide');
  const post = req.method === 'POST';
  const body = post ? String(req.body ?? '') : undefined;
  if (body !== undefined && body.length > MAX_BODY) throw new Error('requête trop volumineuse');
  const type = Object.entries(req.headers ?? {}).find(([k]) => k.toLowerCase() === 'content-type')?.[1];
  /** @type {Record<string, string>} */
  const headers = {
    ...(typeof type === 'string' ? { 'Content-Type': type } : {}),
    ...(binary ? mailCookie(req.headers) : {}),
  };
  // Le cookie Zimbra ne doit jamais partir vers l'intranet ou Moodle, même en base64.
  return request(req.url, { method: post ? 'POST' : 'GET', headers, body }, binary ? [HOSTS.mail] : ALL,
    binary
      ? async (r) => ({ status: r.status, body: (await readCapped(r, req.maxBytes ?? MAX_INLINE)).toString('base64'), base64: true })
      : async (r) => ({ status: r.status, body: await readText(r) }));
}

/**
 * Lit une réponse en bornant la mémoire : taille annoncée, puis flux lu par morceaux.
 * @param {Response} r
 * @param {number} max octets maximum
 * @returns {Promise<Buffer>}
 */
async function readCapped(r, max) {
  const announced = Number(r.headers.get('content-length') ?? 0);
  if (announced > max) {
    if (r.body) await r.body.cancel().catch(() => {});
    throw new Error('fichier trop volumineux');
  }
  if (!r.body) return Buffer.alloc(0);
  const reader = r.body.getReader();
  /** @type {Buffer[]} */
  const chunks = [];
  let total = 0;
  try {
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) break;
      total += chunk.value.byteLength;
      if (total > max) {
        await reader.cancel().catch(() => {});
        throw new Error('fichier trop volumineux');
      }
      chunks.push(Buffer.from(chunk.value));
    }
  } finally {
    reader.releaseLock();
  }
  return Buffer.concat(chunks, total);
}

/** Réponse texte bornée, pour ne pas charger un document géant en mémoire. */
async function readText(/** @type {Response} */ r) {
  return (await readCapped(r, MAX_TEXT)).toString('utf8');
}

/** Fichiers Moodle (jeton dans l'adresse) et pièces jointes (session du webmail). */
function download(/** @type {{ folder: string, url: string, headers?: Record<string, string> }} */ req) {
  if (!req || typeof req !== 'object') throw new Error('requête invalide');
  const moodle = req.folder === 'moodle';
  const host = moodle ? HOSTS.moodle : HOSTS.mail;
  const headers = moodle ? {} : mailCookie(req.headers);
  return request(req.url, { headers }, [host], async (r) => {
    if (!r.ok) throw new Error(`erreur ${r.status}`);
    return readCapped(r, MAX_DOWNLOAD);
  });
}

/** Pièce jointe déposée sur le serveur de mail avant l'envoi. */
function upload(/** @type {{ url: string, headers?: Record<string, string>, name: string, type?: string, data: ArrayBuffer | Uint8Array }} */ req) {
  if (!req || typeof req !== 'object') throw new Error('requête invalide');
  if (!String(req.url).startsWith(`https://${HOSTS.mail}/service/upload?`)) throw new Error('adresse non autorisée');
  const raw = req.data;
  if (!(raw instanceof Uint8Array || raw instanceof ArrayBuffer)) throw new Error('données de fichier invalides');
  const view = raw instanceof Uint8Array ? raw : new Uint8Array(raw);
  if (view.byteLength > MAX_UPLOAD) throw new Error('fichier trop volumineux');
  const form = new FormData();
  const bytes = new Uint8Array(view.byteLength);
  bytes.set(view);
  form.append('file', new Blob([bytes], { type: typeof req.type === 'string' && req.type ? req.type : 'application/octet-stream' }),
    String(req.name).slice(0, 200) || 'fichier');
  return request(req.url, { method: 'POST', body: form, headers: mailCookie(req.headers) }, [HOSTS.mail],
    async (r) => ({ status: r.status, body: await readText(r) }));
}

module.exports = { apiSession, netMessage, http, download, upload, readText };
