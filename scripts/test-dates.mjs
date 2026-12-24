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

const { nextMarkedDay } = await import('../src/lib/dates.ts');
const { homeEdtParams, readHomeEdtRequest } = await import('../src/lib/edt-navigation.ts');
let count = 0;
function test(name, run) {
  run();
  count += 1;
  console.log(`ok ${count} ${name}`);
}

test('vendredi vers lundi en sautant le week-end sans cours', () => {
  assert.equal(nextMarkedDay('2026-01-02', 1, new Set(['2026-01-05'])), '2026-01-05');
});

test('lundi sans cours est sauté jusqu’au mardi', () => {
  assert.equal(nextMarkedDay('2026-01-02', 1, new Set(['2026-01-06'])), '2026-01-06');
});

test('un jour vide en pleine semaine est sauté', () => {
  assert.equal(nextMarkedDay('2026-01-05', 1, new Set(['2026-01-07'])), '2026-01-07');
});

test('le retour arrière choisit le jour de cours précédent', () => {
  assert.equal(nextMarkedDay('2026-01-05', -1, new Set(['2026-01-02'])), '2026-01-02');
});

test('un samedi avec cours reste atteignable', () => {
  assert.equal(nextMarkedDay('2026-01-02', 1, new Set(['2026-01-03'])), '2026-01-03');
});

test('le jour courant est exclu et le plus proche est choisi quel que soit l’ordre du Set', () => {
  const marked = new Set(['2026-01-10', '2026-01-02', '2026-01-07', '2026-01-05']);
  assert.equal(nextMarkedDay('2026-01-02', 1, marked), '2026-01-05');
  assert.equal(nextMarkedDay('2026-01-07', -1, marked), '2026-01-05');
});

test('aucun jour marqué renvoie null', () => {
  assert.equal(nextMarkedDay('2026-01-02', 1, new Set()), null);
  assert.equal(nextMarkedDay('2026-01-02', -1, new Set(['2026-01-05'])), null);
});

test('une très longue période sans cours ne fixe pas de limite arbitraire', () => {
  assert.equal(nextMarkedDay('2026-01-02', 1, new Set(['2028-01-03'])), '2028-01-03');
});

test('« Tout voir » transmet le jour choisi sur l’accueil', () => {
  assert.deepEqual(homeEdtParams('2027-01-14'), { date: '2027-01-14', from: 'accueil' });
  assert.deepEqual(readHomeEdtRequest(homeEdtParams('2027-01-14')), { fromHome: true, day: '2027-01-14' });
});

test('le même jour peut être demandé une seconde fois après consommation des paramètres', () => {
  const first = homeEdtParams('2027-01-14');
  assert.equal(readHomeEdtRequest(first).day, '2027-01-14');
  const consumed = { date: undefined, from: undefined };
  assert.deepEqual(readHomeEdtRequest(consumed), { fromHome: false, day: null });
  assert.deepEqual(readHomeEdtRequest(homeEdtParams('2027-01-14')), { fromHome: true, day: '2027-01-14' });
});

test('une ouverture directe de l’EDT ne remplace pas son jour mémorisé', () => {
  assert.deepEqual(readHomeEdtRequest({}), { fromHome: false, day: null });
  assert.deepEqual(readHomeEdtRequest({ date: '2027-01-14', from: 'onglet' }), { fromHome: false, day: null });
});

test('une date de navigation invalide est ignorée mais reste une demande à consommer', () => {
  for (const date of ['2027-02-30', '2027-1-14', '14/01/2027', ['2027-01-14'], undefined]) {
    assert.deepEqual(readHomeEdtRequest({ date, from: 'accueil' }), { fromHome: true, day: null });
  }
});

console.log(`\n${count} tests de dates et de navigation réussis.`);
