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

const { parseAdeLinks } = await import('../src/lib/intranet-links.ts');
const {
  CAS_HOST,
  HOME_URL,
  INTRANET_HOST,
  IntranetSessionError,
  NOTES_URL,
  hostOf,
  validateIntranetPageUrl,
} = await import('../src/lib/intranet.ts');
let count = 0;
function test(name, run) {
  run();
  count += 1;
  console.log(`ok ${count} ${name}`);
}

test('détecte les liens EDT absolus et relatifs dans leur ordre, sans doublon', () => {
  const html = `
    <a href="/edt/12345">Mon EDT</a>
    <a href="https://intranet.iut-valence.fr/ICS_ADE/67890.ics">iCal</a>
    <a href='/edt/12345'>Doublon</a>
    <a href="/edt/24680/?vue=semaine">Autre</a>`;
  assert.deepEqual(parseAdeLinks(html), ['12345', '67890', '24680']);
});

test('accepte les query et fragments après un identifiant', () => {
  assert.deepEqual(parseAdeLinks('<a href="/edt/13579?vue=jour#cours">EDT</a>'), ['13579']);
  assert.deepEqual(parseAdeLinks('<a href="https://intranet.iut-valence.fr/edt/97531#cours">EDT</a>'), ['97531']);
});

test('refuse les autres hôtes, http, les ports, identifiants et identifiants non numériques', () => {
  const html = `
    <a href="http://intranet.iut-valence.fr/edt/111">http</a>
    <a href="https://example.fr/edt/222">autre hôte</a>
    <a href="https://intranet.iut-valence.fr:443/edt/333">port</a>
    <a href="https://user@intranet.iut-valence.fr/edt/444">identifiants</a>
    <a href="/edt/abc">non numérique</a>
    <a href="https://intranet.iut-valence.fr.evil.example/edt/555">suffixe</a>`;
  assert.deepEqual(parseAdeLinks(html), []);
});

test('ignore prose, scripts, commentaires, paramètres externes et faux attributs', () => {
  const html = `
    <p>Consulte /edt/999999 pour ton emploi du temps</p>
    <a href="https://evil.example/redirect?u=https://intranet.iut-valence.fr/edt/777777">Redirection</a>
    <script>const fake = '<a href="/edt/888888">fake</a>';</script>
    <!-- <a href="/edt/999999">commentaire</a> -->
    <a data-href="/edt/111111">faux attribut</a>
    <a title="href=&quot;/edt/222222&quot;">titre</a>`;
  assert.deepEqual(parseAdeLinks(html), []);
});

test('ignore les injections dans les valeurs et les scripts ou commentaires non fermés', () => {
  const html = `
    <a title="voir href=/edt/424242">titre</a>
    <a data-x=" src='/edt/525252'">donnée</a>
    <script><a href="/edt/626262">script non fermé</a>
    <!-- <a href="/edt/727272">commentaire non fermé</a>`;
  assert.deepEqual(parseAdeLinks(html), []);
});

test('comprend un vrai attribut href après un > dans une autre valeur', () => {
  assert.deepEqual(parseAdeLinks('<a title="1 > 0" href="/edt/828282">EDT</a>'), ['828282']);
});

test('reconnaît le lien EDT réel de l’accueil intranet', () => {
  const html = '<a class="text-decoration-none" href="/edt/73758" target="_blank">73758</a>';
  assert.deepEqual(parseAdeLinks(html), ['73758']);
});

test('exclut les salles spécialisées par libellé, jamais par numéro', () => {
  const html = `
    <a href="/edt/73758">73758</a>
    <a href="/edt/5448">edt salles spécialisées</a>
    <a href="/edt/5448">Mon emploi du temps</a>
    <a href="/edt/9999"><span>EDT</span> SALLES SPECIALISEES</a>
    <a href="/edt/8888" aria-label="edt salle spécialisée">Agenda</a>`;
  assert.deepEqual(parseAdeLinks(html), ['73758', '5448', '9999', '8888']);
  assert.deepEqual(parseAdeLinks(html, { excludeSpecializedRooms: true }), ['73758', '5448']);
});

test('distingue l’agenda des salles d’un EDT mentionnant une salle précise', () => {
  const html = `
    <a href="/edt/7777">Mon EDT en salle spécialisée B204</a>
    <a href="/edt/6666">edt salles spe­cialisées</a>`;
  assert.deepEqual(parseAdeLinks(html, { excludeSpecializedRooms: true }), ['7777']);
});

test('refuse les suffixes de chemin et les formes hors liste blanche', () => {
  const html = `
    <a href="/ICS_ADE/123">sans extension</a>
    <a href="/edt/123.ics">extension sur EDT</a>
    <a href="/edt/123/extra">suffixe EDT</a>
    <a href="/ICS_ADE/123.ics/extra">suffixe iCal</a>`;
  assert.deepEqual(parseAdeLinks(html), []);
});

test('ignore les liens dans SVG et template', () => {
  const html = '<svg><a href="/edt/123">SVG</a></svg><template><a href="/edt/456">inert</a></template>';
  assert.deepEqual(parseAdeLinks(html), []);
});

test('ne détecte rien dans une page sans lien EDT', () => {
  assert.deepEqual(parseAdeLinks('<html><a href="/notes/">Notes</a></html>'), []);
});

test('refuse les URL HTTPS avec port ou identifiants dans hostOf', () => {
  assert.equal(hostOf('https://INTRANET.iut-valence.fr/notes/'), INTRANET_HOST);
  assert.equal(hostOf('http://intranet.iut-valence.fr/'), '');
  assert.equal(hostOf('https://intranet.iut-valence.fr:444/'), '');
  assert.equal(hostOf('https://user@intranet.iut-valence.fr/'), '');
  assert.equal(hostOf('https://user:secret@intranet.iut-valence.fr/'), '');
});

test('accepte uniquement la page finale intranet et distingue le CAS', () => {
  assert.doesNotThrow(() => validateIntranetPageUrl(HOME_URL));
  assert.doesNotThrow(() => validateIntranetPageUrl(NOTES_URL));
  assert.throws(() => validateIntranetPageUrl(`https://${CAS_HOST}/cas/login`), IntranetSessionError);
});

test('refuse les redirections finales hors intranet sans révéler leur URL', () => {
  for (const url of [
    'https://example.fr/',
    'http://intranet.iut-valence.fr/',
    'https://intranet.iut-valence.fr:444/',
    'https://user@intranet.iut-valence.fr/',
    'not-a-url',
  ]) {
    assert.throws(
      () => validateIntranetPageUrl(url),
      (error) => {
        assert.equal(error.message, 'adresse de l’intranet non autorisée');
        assert.equal(error.message.includes(url), false);
        return true;
      },
    );
  }
});

console.log(`\n${count} tests intranet réussis.`);
