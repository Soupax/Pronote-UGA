import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

const stub = `
export class File {
  static downloadFileAsync(...args) { return globalThis.__downloadMock(...args); }
}
`;
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'expo-file-system') {
      return { url: `data:text/javascript,${encodeURIComponent(stub)}`, shortCircuit: true };
    }
    if (specifier.startsWith('.') && !/\.[a-z]+$/i.test(specifier)) {
      try {
        return nextResolve(`${specifier}.ts`, context);
      } catch {
        // Laisse l'erreur de résolution d'origine si le fichier n'existe pas.
      }
    }
    return nextResolve(specifier, context);
  },
});

const { downloadCapped } = await import('../src/lib/download.ts');
let count = 0;
async function test(name, run) {
  await run();
  count += 1;
  console.log(`ok ${count} ${name}`);
}

await test('un téléchargement à la limite exacte conserve les options et sa taille', async () => {
  let options;
  globalThis.__downloadMock = async (_url, _destination, received) => {
    options = received;
    options.onProgress({ bytesWritten: 3, totalBytes: 3 });
    return { info: () => ({ size: 3 }) };
  };
  const result = await downloadCapped('https://example.com/f', {}, undefined, 3, 'Trop volumineux.', true);
  assert.equal(result.bytes, 3);
  assert.equal(options.idempotent, true);
  assert.equal(options.signal.aborted, false);
});

await test('une progression au-dessus du plafond interrompt le téléchargement', async () => {
  globalThis.__downloadMock = async (_url, _destination, options) => {
    options.onProgress({ bytesWritten: 4, totalBytes: 4 });
    assert.equal(options.signal.aborted, true);
    throw new Error('AbortError');
  };
  await assert.rejects(() => downloadCapped('https://example.com/f', {}, undefined, 3, 'Trop volumineux.'), /Trop volumineux/);
});

await test('une longueur totale excessive interrompt même avant les octets', async () => {
  globalThis.__downloadMock = async (_url, _destination, options) => {
    options.onProgress({ bytesWritten: 0, totalBytes: 100 });
    assert.equal(options.signal.aborted, true);
    throw new Error('AbortError');
  };
  await assert.rejects(() => downloadCapped('https://example.com/f', {}, undefined, 3, 'Trop volumineux.'), /Trop volumineux/);
});

await test('la taille réelle est revérifiée si le serveur ment', async () => {
  globalThis.__downloadMock = async () => ({ info: () => ({ size: 4 }) });
  await assert.rejects(() => downloadCapped('https://example.com/f', {}, undefined, 3, 'Trop volumineux.'), /Trop volumineux/);
});

await test('une limite invalide ne lance aucun téléchargement', async () => {
  let called = false;
  globalThis.__downloadMock = async () => { called = true; };
  await assert.rejects(() => downloadCapped('https://example.com/f', {}, undefined, 0, 'Trop volumineux.'), /Limite de téléchargement invalide/);
  assert.equal(called, false);
});

console.log(`\n${count} tests du téléchargement natif borné réussis.`);
