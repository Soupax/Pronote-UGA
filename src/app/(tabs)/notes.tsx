import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button, Empty, Header, IconBtn, Segments } from '@/components/ui';
import { dayKey, shortDay, time } from '@/lib/dates';
import { press } from '@/lib/desktop';
import { page, useWide } from '@/lib/layout';
import { fmt, overall, poleAverage, semesterOf, subjectAverages, ueAverage, ueCoefs, type SubjectAverage } from '@/lib/grades';
import { S1, UE_NAMES } from '@/lib/s1';
import type { Grade } from '@/lib/types';
import { useStore } from '@/store';
import { makeStyles, subjectColor, useTheme } from '@/theme';

const UE = [0, 1, 2] as const;

const plural = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`;

/** Ligne sous le bouton : date de la dernière récupération et ce qu'elle a apporté. */
function intranetStatus(at: number, last: { added: number; updated: number } | null, any: boolean, today: string): string {
  if (!at) return 'Connecte-toi le temps de récupérer tes notes : elles sont rangées par matière, puis la session est fermée.';
  const when = `${dayKey(at) === today ? '' : `le ${shortDay(dayKey(at))} `}à ${time(at)}`;
  if (!any) return `Aucune note publiée sur l’intranet (vérifié ${when}).`;
  const done = !last ? '' : last.added || last.updated
    ? ` : ${[last.added ? plural(last.added, 'nouvelle note', 'nouvelles notes') : '', last.updated ? plural(last.updated, 'note mise à jour', 'notes mises à jour') : ''].filter(Boolean).join(', ')}`
    : ' : rien de nouveau';
  return `Dernière récupération ${when}${done}. Tes coefficients et matières modifiés sont gardés.`;
}

export default function Grades() {
  const s = useStyles();
  const C = useTheme();
  const wide = useWide(); // ordinateur : matières sur deux colonnes
  const { grades, coefs, settings, set, notesSyncedAt, lastImport, today } = useStore();
  const [view, setView] = useState<'subject' | 'ue' | 'date'>('subject');
  const shown = grades.filter((g) => (semesterOf(g.code) ?? settings.semester) === settings.semester);
  // Notes à classer : listées, mais hors des moyennes tant qu'elles n'ont pas de matière.
  const graded = subjectAverages(shown).map((x) => (x.code ? x : { ...x, average: null }));
  const s1 = settings.semester === 1;
  // Au S1, toutes les matières du fichier sont listées, même sans note.
  const subjects: SubjectAverage[] = s1
    ? [
        ...S1.map((x) => {
          const g = graded.find((y) => y.code === x.code);
          return { code: x.code, subject: x.name, grades: g?.grades ?? [], average: g?.average ?? null };
        }),
        ...graded.filter((g) => !S1.some((x) => x.code === g.code)),
      ]
    : graded;
  const label = (code: string) => (code ? S1.find((x) => x.code === code)?.label ?? code : `${press} sur une note pour choisir sa matière`);
  const hasCoefs = subjects.some((x) => ueCoefs(x.code, coefs).some((c) => c > 0));
  const add = (code: string) => router.push({ pathname: '/note', params: { code } });

  const row = (g: Grade, withSubject: boolean) => (
    <Pressable key={g.id} accessibilityRole="button" onPress={() => router.push({ pathname: '/note', params: { id: g.id } })} style={s.row}>
      <View style={{ flex: 1 }}>
        {withSubject ? <Text style={s.subject}>{g.subject.toUpperCase()}</Text> : null}
        <Text style={s.title}>{g.title || 'Évaluation'}</Text>
        <Text style={s.small}>
          {shortDay(g.date)} · coef. {String(g.coef).replace('.', ',')}{g.source === 'intranet' ? ' · intranet' : ''}
        </Text>
      </View>
      <Text style={s.value}>{fmt(g.value)}<Text style={s.small}>/{g.outOf}</Text></Text>
    </Pressable>
  );

  const subjectBox = (x: SubjectAverage) => (
    <View key={x.code} style={s.box}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Ajouter une note : ${x.subject}`} disabled={!x.code}
        onPress={() => add(x.code)} style={[s.head, { borderLeftColor: x.code ? subjectColor(x.subject) : C.muted }]}>
        <View style={{ flex: 1 }}>
          <Text style={s.subject}>{x.subject.toUpperCase()}</Text>
          <Text style={s.small}>{label(x.code)}</Text>
        </View>
        {!x.code ? null : x.average === null
          ? <Text style={s.add}>+ Note</Text>
          : <Text style={s.value}>{fmt(x.average)}</Text>}
      </Pressable>
      {[...x.grades].sort((a, b) => b.date.localeCompare(a.date)).map((g) => row(g, false))}
    </View>
  );

  const ueBox = (u: (typeof UE)[number], list: SubjectAverage[]) => (
    <View key={u} style={s.box}>
      <View style={s.avg}>
        <Text style={s.avgLabel}>UE {settings.semester}.{u + 1} · {UE_NAMES[u]}</Text>
        <Text style={s.avgValue}>{fmt(ueAverage(subjects, coefs, u))}</Text>
      </View>
      <Text style={s.count}>
        {list.filter((x) => x.average !== null).length}/{list.length} matières notées · la moyenne ne compte que celles-ci
      </Text>
      {list.map((x) => (
        <Pressable key={x.code} accessibilityRole="button" onPress={() => add(x.code)} style={s.row}>
          <View style={{ flex: 1, paddingRight: 8 }}>
            <Text style={s.title}>{x.subject}</Text>
            <Text style={s.small}>{label(x.code)} · coef. {String(ueCoefs(x.code, coefs)[u]).replace('.', ',')}</Text>
          </View>
          <Text style={s.value}>{fmt(x.average)}</Text>
        </Pressable>
      ))}
    </View>
  );

  // Ordinateur : deux colonnes équilibrées selon le nombre de lignes de chaque bloc.
  const columns = (items: [ReactNode, number][]) => {
    if (!wide) return items.map(([node]) => node);
    const cols: ReactNode[][] = [[], []];
    const size = [0, 0];
    for (const [node, weight] of items) {
      const i = size[0] <= size[1] ? 0 : 1;
      cols[i].push(node);
      size[i] += weight;
    }
    return (
      <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
        {cols.map((c, i) => <View key={i} style={{ flex: 1, gap: 12, minWidth: 0 }}>{c}</View>)}
      </View>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header title="Notes" subtitle={`Semestre ${settings.semester}`} right={<>
        <IconBtn name="options-outline" label="Coefficients des UE" onPress={() => router.push('/coefs')} />
        <IconBtn name="add" label="Ajouter une note" onPress={() => router.push('/note')} />
      </>} />
      <ScrollView contentContainerStyle={[{ padding: 12, gap: 12 }, wide && { padding: 18 }, page(1100)]}>
        <Segments value={settings.semester} onChange={(semester) => set('settings', (p) => ({ ...p, semester }))}
          options={[{ value: 1 as 1 | 2, label: 'Semestre 1' }, { value: 2 as 1 | 2, label: 'Semestre 2' }]} />
        <Segments value={view} onChange={setView}
          options={[{ value: 'subject', label: 'Matières' }, { value: 'ue', label: 'UE' }, { value: 'date', label: 'Par date' }]} />
        {subjects.length ? (
          <View style={s.box}>
            {(s1
              ? [['Ressources', poleAverage(subjects, false)], ['SAÉ', poleAverage(subjects, true)]] as const
              : [['Moyenne indicative', overall(subjects)]] as const
            ).map(([name, v]) => (
              <View key={name} style={s.avg}>
                <Text style={s.avgLabel}>{name}</Text>
                <Text style={s.avgValue}>{fmt(v)}</Text>
              </View>
            ))}
            {hasCoefs ? (
              <View style={{ flexDirection: 'row' }}>
                {UE.map((u) => (
                  <View key={u} style={s.ue}>
                    <Text style={s.small}>{s1 ? UE_NAMES[u] : `UE ${u + 1}`}</Text>
                    <Text style={s.ueValue}>{fmt(ueAverage(subjects, coefs, u))}</Text>
                  </View>
                ))}
              </View>
            ) : (
              <Pressable accessibilityRole="button" onPress={() => router.push('/coefs')}>
                <Text style={s.hint}>Saisir les coefficients pour calculer les UE</Text>
              </Pressable>
            )}
          </View>
        ) : <Empty text={`Aucune note ce semestre. ${press} sur + pour en ajouter une.`} />}

        {view === 'subject'
          ? columns(subjects.map((x) => [subjectBox(x), 2 + x.grades.length]))
          : view === 'ue'
          ? columns(UE.flatMap((u) => {
            const list = subjects.filter((x) => ueCoefs(x.code, coefs)[u] > 0);
            return list.length ? [[ueBox(u, list), 3 + list.length]] : [];
          }))
          : shown.length
            ? <View style={s.box}>{[...shown].sort((a, b) => b.date.localeCompare(a.date)).map((g) => row(g, true))}</View>
            : null}
        <View style={[s.box, { padding: 13, gap: 10 }]}>
          <Text style={s.title}>Notes de l’intranet</Text>
          <Text style={s.small}>{intranetStatus(notesSyncedAt, lastImport, grades.some((g) => g.source === 'intranet'), today)}</Text>
          <Button kind="plain" label="Récupérer les notes de l’intranet" onPress={() => router.push('/intranet')} />
        </View>
      </ScrollView>
    </View>
  );
}

const useStyles = makeStyles((C) => ({
  box: { backgroundColor: C.card, borderRadius: 10, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, borderColor: C.line },
  avg: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 9, backgroundColor: C.greenSoft },
  avgLabel: { fontSize: 15, fontWeight: '600', color: C.greenDark },
  avgValue: { fontSize: 22, fontWeight: '700', color: C.greenDark },
  ue: { flex: 1, alignItems: 'center', padding: 10 },
  ueValue: { fontSize: 17, fontWeight: '700', color: C.text },
  hint: { color: C.green, padding: 13, fontSize: 14, textAlign: 'center' },
  add: { color: C.green, fontWeight: '700', fontSize: 14 },
  count: { color: C.muted, fontSize: 12, paddingHorizontal: 14, paddingVertical: 8 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, borderLeftWidth: 5, padding: 11, backgroundColor: C.soft },
  subject: { fontSize: 13, fontWeight: '700', color: C.text },
  row: { flexDirection: 'row', alignItems: 'center', padding: 11, paddingLeft: 16, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.line },
  title: { fontSize: 15, color: C.text },
  small: { fontSize: 12, color: C.muted },
  value: { fontSize: 17, fontWeight: '700', color: C.text },
}));
