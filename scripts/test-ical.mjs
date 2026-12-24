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

const { parseAde, parseSummary } = await import('../src/lib/ical.ts');

let count = 0;
function test(name, run) {
  run();
  count += 1;
  console.log(`ok ${count} ${name}`);
}

const cases = [
  ['SAE14 et 15 - EXAMEN', { code: 'SAE14', subject: 'SAÉ 14 et 15', kind: 'Examen', detail: '' }],
  ['SAE14 ET 15 - EXAMEN', { code: 'SAE14', subject: 'SAÉ 14 et 15', kind: 'Examen', detail: '' }],
  ['SAE14 et 15', { code: 'SAE14', subject: 'SAÉ 14 et 15', kind: 'Cours', detail: '' }],
  ['SAE14, SAE15 - EXAMEN', { code: 'SAE14', subject: 'SAÉ 14 et 15', kind: 'Examen', detail: '' }],
  ['SAE14 et SAE15 et SAE16 - EXAMEN', { code: 'SAE14', subject: 'SAÉ 14 et 15 et 16', kind: 'Examen', detail: '' }],
  ['SAÉ 14 et 15 - Examen', { code: 'SAE14', subject: 'SAÉ 14 et 15', kind: 'Examen', detail: '' }],
  ['R101 et R102 - EXAMEN', { code: 'R101', subject: 'R101 et R102', kind: 'Examen', detail: '' }],
  ['R101/R102 - TD1', { code: 'R101', subject: 'R101 et R102', kind: 'TD', detail: '' }],
  ['SAE14 et 15 - Projet - EXAMEN', { code: 'SAE14', subject: 'Projet', kind: 'Examen', detail: 'SAÉ 14 et 15' }],
  ['R113 - Maths - QCM Logs', { code: 'R113', subject: 'Maths', kind: 'Cours', detail: 'QCM Logs' }],
  ['R107 - Fondamentaux de la programmation TD1', { code: 'R107', subject: 'Fondamentaux de la programmation', kind: 'TD', detail: '' }],
  ['SAE14 - EXAMEN', { code: 'SAE14', subject: 'SAÉ 14', kind: 'Examen', detail: '' }],
  ['SAE14 - Soutenance (tiers temps)', { code: 'SAE14', subject: 'SAÉ 14', kind: 'Examen', detail: 'Tiers temps · Soutenance' }],
  ['RC01 - Statistiques CM', { code: 'R116', subject: 'Statistiques', kind: 'CM', detail: '' }],
  ['R110 - Anglais et communication', { code: 'R110', subject: 'Anglais et communication', kind: 'Cours', detail: '' }],
  ['R110 - Anglais EXAMEN Rattrapage', { code: 'R110', subject: 'Anglais', kind: 'Examen', detail: 'Rattrapage' }],
  ["R108 - Systèmes d'exploitation - EXAMEN - TP3et4", { code: 'R108', subject: "Systèmes d'exploitation", kind: 'Examen', detail: 'TP3et4' }],
  ['R107 - 12 groupes - TD1', { code: 'R107', subject: '12 groupes', kind: 'TD', detail: '' }],
  ['R210 - Anglais - TD2', { code: 'R210', subject: 'Anglais', kind: 'TD', detail: '' }],
  ['SAE 21 - TP4', { code: 'SAE21', subject: 'SAÉ 21', kind: 'TP', detail: '' }],
  ['Cours', { code: '', subject: 'Cours', kind: 'Cours', detail: '' }],
];

for (const [summary, expected] of cases) {
  test(`parseSummary(${JSON.stringify(summary)})`, () => {
    const { codes, ...actual } = parseSummary(summary);
    assert.deepEqual(actual, expected);
    assert.ok(Array.isArray(codes));
  });
}

test('parseSummary conserve tous les codes des événements multi-codes', () => {
  assert.deepEqual(parseSummary('SAE14 et 15 - EXAMEN').codes, ['SAE14', 'SAE15']);
  assert.deepEqual(parseSummary('R101/R102 - TD1').codes, ['R101', 'R102']);
});

test('parseAde conserve le nom ADE, le titre brut et le badge', () => {
  const text = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Pronote UGA//Test//FR',
    'BEGIN:VEVENT',
    'UID:sae14-15@example.invalid',
    'DTSTART:20270112T130000',
    'DTEND:20270112T150000',
    'SUMMARY:SAE14 et 15 - EXAMEN',
    'LOCATION:C113-A',
    'DESCRIPTION:SAE14 et 15 - EXAMEN\\nC113-A\\nRAMBIL MOHAMED\\nRT1-TD2-TP4',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
  const lessons = parseAde(text);
  assert.equal(lessons.length, 1);
  assert.equal(lessons[0].code, 'SAE14');
  assert.deepEqual(lessons[0].codes, ['SAE14', 'SAE15']);
  assert.equal(lessons[0].subject, 'SAÉ 14 et 15');
  assert.equal(lessons[0].fullName, 'SAE14 et 15 - EXAMEN');
  assert.equal(lessons[0].kind, 'Examen');
  assert.equal(lessons[0].detail, '');
  assert.equal(lessons[0].room, 'C113-A');
  assert.equal(lessons[0].teacher, 'RAMBIL MOHAMED');
});

test('les noms ADE restent distincts des noms officiels réservés aux Notes', () => {
  assert.equal(parseSummary('R110 - Anglais EXAMEN Rattrapage').subject, 'Anglais');
  assert.equal(parseSummary('R113 - Maths - QCM Logs').subject, 'Maths');
  assert.equal(parseSummary('SAE14 et 15 - EXAMEN').subject, 'SAÉ 14 et 15');
});

console.log(`\n${count} tests iCal réussis.`);
