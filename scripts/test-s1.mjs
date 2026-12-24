import assert from 'node:assert/strict';

const { S1, catalogSubject } = await import('../src/lib/s1.ts');

// Relevé de BUT-UE-Compétences.xlsx, feuille S1 : code compact, code officiel, nom, coefficient, UE 1.1/1.2/1.3.
const EXPECTED = [
  ['R101', 'R1.01', 'Initiation aux réseaux informatiques', 21, [13, 4, 4]],
  ['R102', 'R1.02', 'Principes et architecture des réseaux', 12, [12, 0, 0]],
  ['R103', 'R1.03', 'Réseaux locaux et équipements actifs', 11, [7, 2, 2]],
  ['R104', 'R1.04', 'Fondamentaux des systèmes électroniques', 16, [8, 8, 0]],
  ['R105', 'R1.05', 'Supports de transmission pour les réseaux locaux', 6, [0, 6, 0]],
  ['R106', 'R1.06', 'Architecture des systèmes numériques et informatiques', 10, [5, 0, 5]],
  ['R107', 'R1.07', 'Fondamentaux de la programmation', 19, [0, 0, 19]],
  ['R108', 'R1.08', "Bases des systèmes d'exploitation", 12, [6, 0, 6]],
  ['R109', 'R1.09', 'Introduction aux technologies Web', 4, [0, 0, 4]],
  ['R110', 'R1.10', 'Anglais de communication et initiation au vocabulaire technique', 15, [5, 5, 5]],
  ['R111', 'R1.11', 'Expression-Culture-Communication Professionnelles 1', 14, [4, 5, 5]],
  ['R112', 'R1.12', "PPP: Connaître son champ d'activité", 6, [2, 2, 2]],
  ['R113', 'R1.13', 'Mathématiques du signal', 10, [4, 6, 0]],
  ['R114', 'R1.14', 'Mathématiques des transmissions', 10, [4, 6, 0]],
  ['R115', 'R1.15', 'Gestion de projet', 6, [0, 3, 3]],
  ['R116', 'R1.16.AL', 'Statistiques', 8, [2, 6, 0]],
  ['SAE11', 'SAE1.01', 'RT1 "Sensibilisation à l\'hygiène informatique et à la cybersécurité"', 10, [10, 0, 0]],
  ['SAE12', 'SAE1.02', 'RT1 "S’initier aux réseaux informatiques"', 31, [31, 0, 0]],
  ['SAE13', 'SAE1.03', 'RT2 "Découvrir un dispositif de transmission"', 36, [0, 36, 0]],
  ['SAE14', 'SAE1.04', 'RT3 "Se présenter sur Internet"', 8, [0, 0, 8]],
  ['SAE15', 'SAE1.05', 'RT3 "Traiter des données"', 35, [0, 0, 35]],
  ['SAE16', 'SAE1.06', 'Portfolio', 0, [0, 0, 0]],
];

let count = 0;
function test(name, run) {
  run();
  count += 1;
  console.log(`ok ${count} ${name}`);
}

test('les 22 entrées reprennent les noms et coefficients du tableur S1', () => {
  assert.equal(S1.length, EXPECTED.length);
  for (const [code, label, name, coef, ue] of EXPECTED) {
    const actual = S1.find((x) => x.code === code);
    assert.ok(actual, `Entrée absente : ${code}`);
    assert.equal(actual.label, label, code);
    assert.equal(actual.name, name, code);
    assert.equal(actual.coef, coef, code);
    assert.deepEqual(actual.ue, ue, code);
  }
});

test('tout ancien libellé S1 est remplacé, y compris un intitulé personnalisé', () => {
  for (const x of S1) {
    assert.equal(catalogSubject(x.code, x.name), x.name, x.code);
    assert.equal(catalogSubject(x.code, 'Ancien intitulé quelconque'), x.name, x.code);
  }
  assert.equal(catalogSubject('SAE14', ''), S1.find((x) => x.code === 'SAE14').name);
  assert.equal(catalogSubject('SAE14', 'Mon intitulé personnalisé'), S1.find((x) => x.code === 'SAE14').name);
  assert.equal(catalogSubject('R999', 'Matière libre'), 'Matière libre');
});

test('les libellés S1 viennent toujours du tableur sans modifier le S2', () => {
  assert.equal(catalogSubject('R110', 'Anglais Rattrapage'), S1.find((x) => x.code === 'R110').name);
  assert.equal(catalogSubject('R102', 'Archi réseaux'), S1.find((x) => x.code === 'R102').name);
  assert.equal(catalogSubject('R114', 'Maths'), S1.find((x) => x.code === 'R114').name);
  assert.equal(catalogSubject('R210', 'Anglais'), 'Anglais');
  assert.equal(catalogSubject('R210', 'Mon nom S2 personnalisé'), 'Mon nom S2 personnalisé');
});

console.log(`\n${count} tests du catalogue S1 réussis.`);
