import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

registerHooks({
  resolve(specifier, context, nextResolve) {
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

const { MAX_INLINE_IMAGE_BYTES, MAX_INLINE_TOTAL_BYTES } = await import('../src/lib/file-limits.ts');
const { matrixImageMimeType, resolveMailInlineImages, sanitizeMailHtml } = await import('../src/lib/html-mail.ts');
const { outgoingImageMimeType } = await import('../src/lib/outgoing-html.ts');

let count = 0;
function test(name, run) {
  return Promise.resolve(run()).then(() => {
    count += 1;
    console.log(`ok ${count} ${name}`);
  });
}
const image = (cid, mimetype = 'image/png') => ({ cid, part: `${cid}.png`, mimetype });
const png = (cid) => ({ src: `data:image/png;base64,${cid === 'a' ? 'AA==' : 'BB=='}`, bytes: 1 });

await test('les types MIME sont canoniques et limités aux images matricielles', () => {
  for (const mime of ['image/png', 'image/jpeg', 'image/jpg', 'image/gif', 'image/webp']) {
    assert.equal(matrixImageMimeType(mime), mime);
    assert.equal(outgoingImageMimeType(mime), mime);
  }
  assert.equal(matrixImageMimeType(' Image/PNG; name="logo.png" '), 'image/png');
  for (const mime of ['image/svg+xml', 'text/plain', 'image/', '', 'image/png\"><meta http-equiv=refresh>']) {
    assert.equal(matrixImageMimeType(mime), '', mime);
    assert.equal(outgoingImageMimeType(mime), '', mime);
  }
});

await test('une image valide remplace son cid par une data URL', async () => {
  const result = await resolveMailInlineImages('<p><img src="cid:logo"></p>', [image('logo')], async () => png('a'));
  assert.ok(result.includes('src="data:image/png;base64,AA=="'));
  assert.ok(!result.includes('cid:logo'));
});

await test('un MIME piégé est refusé avant tout téléchargement', async () => {
  let called = false;
  const result = await resolveMailInlineImages('<p><img src="cid:logo"></p>', [
    image('logo', 'image/png\"><meta http-equiv="refresh" content="0;url=https://evil.example">'),
  ], async () => {
    called = true;
    return png('a');
  });
  assert.equal(called, false);
  assert.ok(result.includes('cid:logo'));
  assert.ok(!result.includes('<meta'));
  assert.ok(!result.includes('evil.example'));
});

await test('le HTML est réassainit après une insertion malveillante', async () => {
  const result = await resolveMailInlineImages('<p><img src="cid:logo"></p>', [image('logo')], async () => ({
    src: 'data:image/png;base64,AA==\"><meta http-equiv="refresh" content="0;url=https://evil.example"><img src="x" onerror="alert(1)">',
    bytes: 1,
  }));
  assert.ok(!result.includes('<meta'));
  assert.ok(!result.includes('http-equiv'));
  assert.ok(!result.includes('onerror'));
  assert.ok(!result.includes('evil.example'));
});

await test('une image au-dessus du plafond individuel est ignorée', async () => {
  const result = await resolveMailInlineImages('<p><img src="cid:logo"></p>', [image('logo')], async () => ({
    src: 'data:image/png;base64,AA==', bytes: MAX_INLINE_IMAGE_BYTES + 1,
  }));
  assert.ok(result.includes('cid:logo'));
  assert.ok(!result.includes('data:image'));
});

await test('le budget total borne les téléchargements et reste séquentiel', async () => {
  let active = 0;
  let maxActive = 0;
  const calls = [];
  const allowances = [];
  const sources = { a: 'AA==', b: 'BB==', c: 'CC==', d: 'DD==' };
  const ids = ['a', 'b', 'c', 'd'];
  const html = `<p>${ids.map((id) => `<img src="cid:${id}">`).join('')}</p>`;
  const result = await resolveMailInlineImages(html, ids.map((id) => image(id)), async (img, _mime, maxBytes) => {
    calls.push(img.cid);
    allowances.push(maxBytes);
    active += 1;
    maxActive = Math.max(maxActive, active);
    await Promise.resolve();
    active -= 1;
    return { src: `data:image/png;base64,${sources[img.cid]}`, bytes: maxBytes };
  });
  assert.equal(maxActive, 1);
  assert.deepEqual(calls, ['a', 'b', 'c']);
  assert.deepEqual(allowances, [MAX_INLINE_IMAGE_BYTES, MAX_INLINE_IMAGE_BYTES, MAX_INLINE_TOTAL_BYTES - 2 * MAX_INLINE_IMAGE_BYTES]);
  assert.ok(result.includes('data:image/png;base64,AA=='));
  assert.ok(result.includes('data:image/png;base64,BB=='));
  assert.ok(result.includes('data:image/png;base64,CC=='));
  assert.ok(result.includes('cid:d'));
  assert.ok(!result.includes('data:image/png;base64,DD=='));
});

await test('un échec laisse le cid sans bloquer les images suivantes', async () => {
  const result = await resolveMailInlineImages('<p><img src="cid:a"><img src="cid:b"></p>', [image('a'), image('b')], async (img) => {
    if (img.cid === 'a') throw new Error('indisponible');
    return png('b');
  });
  assert.ok(result.includes('cid:a'));
  assert.ok(result.includes('data:image/png;base64,BB=='));
});

await test('des échecs répétés épuisent le budget au lieu de télécharger sans limite', async () => {
  const allowances = [];
  const ids = ['a', 'b', 'c', 'd', 'e'];
  const html = `<p>${ids.map((id) => `<img src="cid:${id}">`).join('')}</p>`;
  const result = await resolveMailInlineImages(html, ids.map((id) => image(id)), async (_img, _mime, maxBytes) => {
    allowances.push(maxBytes);
    throw new Error('indisponible');
  });
  assert.deepEqual(allowances, [MAX_INLINE_IMAGE_BYTES, MAX_INLINE_IMAGE_BYTES, MAX_INLINE_TOTAL_BYTES - 2 * MAX_INLINE_IMAGE_BYTES]);
  for (const id of ids) assert.ok(result.includes(`cid:${id}`));
});

await test('une image absente du HTML ne déclenche aucun téléchargement', async () => {
  let called = false;
  const result = await resolveMailInlineImages('<p>Texte seul</p>', [image('unused')], async () => {
    called = true;
    return png('a');
  });
  assert.equal(called, false);
  assert.equal(result, '<p>Texte seul</p>');
});

await test('les schémas obfusqués et attributs URL secondaires sont refusés', () => {
  const result = sanitizeMailHtml('<a href="java\tscript:alert(1)" srcset="https://evil.example/a.png" xlink:href="javascript:alert(1)">lien</a><img src="da\tta:text/plain;base64,AA==">');
  assert.ok(!result.includes('javascript'));
  assert.ok(!result.includes('srcset'));
  assert.ok(!result.includes('xlink:href'));
  assert.ok(!result.includes('data:text'));
  assert.ok(sanitizeMailHtml('<a href="https://example.com/a b">lien</a>').includes('https://example.com/a b'));
});

await test('les entités HTML ne contournent pas la comparaison de schéma', () => {
  const result = sanitizeMailHtml('<a href="javascript&colon;alert(1)">a</a><a href="jav&#x09;ascript:alert(1)">b</a><a href="&#106;avascript&colon;alert(1)">c</a><img src="data&colon;image/svg+xml;base64,AA==">');
  assert.ok(!result.includes('javascript'));
  assert.ok(!result.includes('data:image/svg'));
  const legit = '<img alt="see /src=javascript:alert(1)" src="ok.png">';
  assert.equal(sanitizeMailHtml(legit), legit);
});

await test('les data URL SVG et non matricielles restent refusées', () => {
  const result = sanitizeMailHtml('<img src="data:image/svg+xml;base64,AA=="><img src="data:text/plain;base64,AA==">');
  assert.ok(!result.includes('data:image/svg'));
  assert.ok(!result.includes('data:text/plain'));
});

console.log(`\n${count} tests des images inline réussis.`);
