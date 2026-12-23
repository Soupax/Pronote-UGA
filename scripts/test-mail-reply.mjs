import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

// Node 24 : résout les imports TypeScript relatifs sans extension du projet.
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

const { restoreMailImagesForDisplay, sanitizeMailHtml } = await import('../src/lib/html-mail.ts');
const { buildReplyHtml, buildReplyText } = await import('../src/lib/mail-reply.ts');
const { sanitizeOutgoingHtml } = await import('../src/lib/outgoing-html.ts');
const { draftBody } = await import('../src/lib/zimbra.ts');

let count = 0;
function test(name, run) {
  run();
  count += 1;
  console.log(`ok ${count} ${name}`);
}

const origin = {
  id: '123', mid: '<original@example.fr>', subject: 'Original', date: Date.UTC(2026, 11, 14, 12),
  from: { a: 'sender@example.fr', p: 'Expéditeur', t: 'f' },
  replyTo: undefined, to: [], attachments: [],
  text: 'Bonjour,\nligne <texte> & suite',
  html: '<table><tr><td style="padding:8px">Cellule</td></tr></table>'
    + '<a href="https://example.fr/lien">Lien sûr</a>'
    + '<img dfsrc="cid:<logo@example.fr>" alt="Logo">'
    + '<img src="cid:orphelin" alt="Orphelin">'
    + '<img dfsrc="https://tracker.example.fr/pixel" alt="Pixel">'
    + '<img src="https://cdn.example.fr/image.png" alt="Distante">',
  inline: [{ cid: 'logo@example.fr', part: '1.2', mimetype: 'image/png' }],
};

const response = 'Réponse <script>alert(1)</script> & "test"';
const replyText = buildReplyText(response, origin);
const replyHtml = buildReplyHtml(response, origin);

test('la version texte conserve la réponse et la citation', () => {
  assert.ok(replyText.startsWith(response));
  assert.ok(replyText.includes('a écrit :\n> Bonjour,\n> ligne <texte> & suite'));
});

test('la réponse utilisateur est échappée dans le HTML', () => {
  assert.ok(replyHtml.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.ok(!replyHtml.includes('<script>'));
  assert.ok(replyHtml.includes('&amp;'));
});

test('le HTML cité conserve les tableaux, styles sûrs et liens HTTP(S)', () => {
  assert.ok(replyHtml.includes('<table>'));
  assert.ok(replyHtml.includes('style="padding:8px"'));
  assert.ok(replyHtml.includes('href="https://example.fr/lien"'));
  assert.ok(replyHtml.includes('src="https://cdn.example.fr/image.png"'));
});

test('les cid: sont canoniques et les cid: orphelins retirés', () => {
  assert.ok(replyHtml.includes('src="cid:logo@example.fr"'));
  assert.ok(!replyHtml.includes('cid:<'));
  assert.ok(!replyHtml.includes('orphelin'));
});

test('dfsrc est réactivé après validation pour l’affichage et l’envoi', () => {
  const source = sanitizeMailHtml('<img dfsrc="https://tracker.example.fr/pixel">');
  assert.ok(source.includes('dfsrc'));
  assert.ok(!source.includes(' src='));
  assert.ok(restoreMailImagesForDisplay(source).includes(' src="https://tracker.example.fr/pixel"'));
  assert.ok(!restoreMailImagesForDisplay('<img dfsrc="javascript:alert(1)">').includes('src='));
  assert.ok(!sanitizeOutgoingHtml('<img dfsrc="javascript:alert(1)">').includes('src='));
  assert.ok(!sanitizeOutgoingHtml('<img dfsrc="data:image/png;base64,AAAA">').includes('src='));
  assert.ok(!replyHtml.includes('dfsrc'));
  assert.ok(replyHtml.includes('src="https://tracker.example.fr/pixel"'));
});

test('un HTML qui ferme le blockquote ne peut pas sortir de la citation', () => {
  const hostile = { ...origin, html: '</blockquote></body></html><div>Texte</div><script>alert(1)</script>' };
  const html = buildReplyHtml('Réponse', hostile);
  assert.equal((html.match(/<blockquote/g) ?? []).length, 1);
  assert.equal((html.match(/<body/g) ?? []).length, 0); // le document est ajouté par draftBody
  assert.ok(!html.includes('<script>'));
});

test('le parseur neutralise entités, SVG/MathML, CSS actif et attributs URL', () => {
  const clean = sanitizeOutgoingHtml(`
    <script>alert(1)</script><style>body{display:none}</style>
    <svg><a xlink:href="javascript:alert(1)">svg</a></svg><math>math</math>
    <a href="&#106;avascript:alert(1)">entité</a><a href="java&colon;script:alert(1)">colonne</a>
    <p onclick="alert(1)" style="color:red;position:fixed;background-image:url(https://evil.example);font-family:Arial, sans-serif">Texte</p>
    <img src="data:image/png;base64,AAAA" srcset="https://evil.example 2x" onerror="alert(1)">`);
  for (const forbidden of ['<script', '<style', '<svg', '<math', 'onclick', 'onerror', 'srcset', 'data:', 'position', 'background-image', 'javascript:', 'xlink:href']) {
    assert.ok(!clean.includes(forbidden), forbidden);
  }
  assert.ok(clean.includes('style="color:red;font-family:Arial, sans-serif"'));
  assert.ok(clean.includes('<a>entit&#233;</a>'));
  assert.ok(clean.includes('<a>colonne</a>'));
});

test('les doublons d’attributs, rawtext et mailto avec query sont neutralisés', () => {
  const clean = sanitizeOutgoingHtml(`
    <a href="https://safe.example" href="javascript:alert(1)">premier</a>
    <a href="javascript:alert(1)" href="https://safe.example">second</a>
    <a href="mailto:a@b.fr">mail simple</a><a href="mailto:a@b.fr?body=%0D%0A">query</a>
    <xmp><script>alert(1)</script></xmp><noembed><script>alert(2)</script></noembed>
    <plaintext><img src=x onerror=alert(1)>`);
  for (const forbidden of ['javascript:', '<script', '<xmp', '<noembed', '<plaintext', '<img', '?body=']) {
    assert.ok(!clean.includes(forbidden), forbidden);
  }
  assert.equal((clean.match(/href="https:\/\/safe\.example"/g) ?? []).length, 1);
  assert.ok(clean.includes('href="mailto:a@b.fr"'));
  assert.ok(clean.includes('&lt;script&gt;'));
});

test('draftBody construit alternative puis related avec les images et les aides', () => {
  const body = draftBody('me@example.fr', {
    to: ['destinataire@example.fr'], subject: 'Re: Original', text: replyText, html: replyHtml,
    inline: origin.inline, aids: ['upload-1'], reply: { id: origin.id, mid: origin.mid },
  });
  const m = body.m;
  assert.equal(m.origid, '123');
  assert.equal(m.rt, 'r');
  assert.equal(m.irt._content, origin.mid);
  assert.equal(m.attach.aid, 'upload-1');
  assert.equal(m.mp.length, 1);
  const alternative = m.mp[0];
  assert.equal(alternative.ct, 'multipart/alternative');
  assert.equal(alternative.mp[0].ct, 'text/plain');
  const related = alternative.mp[1];
  assert.equal(related.ct, 'multipart/related');
  assert.equal(related.mp[0].ct, 'text/html');
  const htmlDocument = related.mp[0].content._content;
  assert.ok(htmlDocument.startsWith('<html><body'));
  assert.equal((htmlDocument.match(/<html/g) ?? []).length, 1);
  assert.equal((htmlDocument.match(/<body/g) ?? []).length, 1);
  assert.equal(related.mp[1].ct, 'image/png');
  assert.equal(related.mp[1].ci, 'logo@example.fr');
  assert.equal(related.mp[1].cd, 'inline');
  assert.deepEqual(related.mp[1].attach, { mp: { mid: '123', part: '1.2' } });
  const serialized = JSON.stringify(body);
  assert.ok(!serialized.includes('data:'));
  assert.ok(!serialized.includes('ZM_AUTH_TOKEN'));
  assert.ok(!serialized.includes('Cookie'));
});

test('un nouveau message et un original sans HTML gardent la structure texte', () => {
  const plain = draftBody('me@example.fr', { to: ['destinataire@example.fr'], subject: 'Test', text: 'Bonjour' });
  assert.equal(plain.m.mp.length, 1);
  assert.equal(plain.m.mp[0].ct, 'text/plain');
  assert.equal(plain.m.mp[0].content._content, 'Bonjour');
  assert.equal(buildReplyHtml('Réponse', { ...origin, html: '' }), '');
  const withoutHtml = draftBody('me@example.fr', {
    to: ['destinataire@example.fr'], subject: 'Re: Original', text: replyText, html: '',
    reply: { id: origin.id, mid: origin.mid },
  });
  assert.equal(withoutHtml.m.mp[0].ct, 'text/plain');
});

test('les images non matricielles et les rattachements invalides sont refusés', () => {
  const svg = [{ cid: 'vector', part: '1.2', mimetype: 'image/svg+xml' }];
  const html = buildReplyHtml('Réponse', { ...origin, html: '<img src="cid:vector">', inline: svg });
  assert.ok(!html.includes('cid:vector'));
  assert.throws(() => draftBody('me@example.fr', {
    to: ['destinataire@example.fr'], subject: 'Re: Original', text: 'Texte', html: '<p>HTML</p>',
    inline: origin.inline,
  }), /sans message d’origine/);
  assert.throws(() => draftBody('me@example.fr', {
    to: ['destinataire@example.fr'], subject: 'Re: Original', text: 'Texte', html: '<p>HTML</p>',
    inline: origin.inline, reply: { id: 'invalid', mid: '' },
  }), /identifiant du message d’origine invalide/);
});

console.log(`\n${count} tests de réponse HTML réussis.`);
