import assert from 'node:assert/strict';
import Module, { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
let fetchImpl = async () => { throw new Error('fetch inattendu'); };
let fetchCalls = 0;
const api = {
  webRequest: { onBeforeRequest() {} },
  setPermissionRequestHandler() {},
  setPermissionCheckHandler() {},
  fetch: (...args) => { fetchCalls += 1; return fetchImpl(...args); },
};
const original = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === 'electron') return {
    app: { isPackaged: true },
    shell: { openExternal: async () => {} },
    session: { fromPartition: () => api },
  };
  return original.call(this, request, parent, isMain);
};

const network = require('../desktop/lib/network.js');
const url = 'https://webmail.etu.univ-grenoble-alpes.fr/service/home/~/?auth=co&id=x&part=1';
let count = 0;
async function test(name, run) {
  await run();
  count += 1;
  console.log(`ok ${count} ${name}`);
}

try {
  await test('les plafonds invalides sont refusés avant tout réseau', () => {
    for (const req of [
      { url, base64: true, maxBytes: 0 },
      { url, base64: true, maxBytes: 1.5 },
      { url, base64: true, maxBytes: 10 * 1024 * 1024 + 1 },
      { url, maxBytes: 1024 },
    ]) {
      assert.throws(() => network.http(req), /limite de téléchargement invalide/);
    }
    assert.equal(fetchCalls, 0);
  });

  await test('un flux binaire à la limite exacte est accepté', async () => {
    fetchImpl = async () => new Response(Uint8Array.from([1, 2, 3]));
    const result = await network.http({ url, base64: true, maxBytes: 3 });
    assert.equal(result.body, 'AQID');
  });

  await test('un dépassement pendant le flux annule sa lecture', async () => {
    let cancelled = false;
    fetchImpl = async () => new Response(new ReadableStream({
      pull(controller) { controller.enqueue(Uint8Array.from([1, 2, 3, 4])); },
      cancel() { cancelled = true; },
    }));
    await assert.rejects(() => network.http({ url, base64: true, maxBytes: 3 }), /fichier trop volumineux/);
    assert.equal(cancelled, true);
  });

  await test('une longueur annoncée excessive est refusée et son flux annulé', async () => {
    let cancelled = false;
    fetchImpl = async () => new Response(new ReadableStream({
      pull(controller) { controller.enqueue(Uint8Array.from([1, 2, 3, 4])); },
      cancel() { cancelled = true; },
    }), { headers: { 'content-length': '4' } });
    await assert.rejects(() => network.http({ url, base64: true, maxBytes: 3 }), /fichier trop volumineux/);
    assert.equal(cancelled, true);
  });

  await test('les réponses texte sont bornées sans changer leur décodage', async () => {
    assert.equal(await network.readText(new Response('Bonjour')), 'Bonjour');
    await assert.rejects(
      () => network.readText(new Response(null, { headers: { 'content-length': String(25 * 1024 * 1024 + 1) } })),
      /fichier trop volumineux/,
    );
  });
} finally {
  Module._load = original;
}

console.log(`\n${count} tests du réseau Electron réussis.`);
