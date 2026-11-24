import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Empty, Header, IconBtn, Segments } from '@/components/ui';
import { shortDay } from '@/lib/dates';
import { fmt, overall, semesterOf, subjectAverages, ueAverage } from '@/lib/grades';
import type { Grade } from '@/lib/types';
import { useStore } from '@/store';
import { C, subjectColor } from '@/theme';

const UE = [0, 1, 2] as const;

export default function Grades() {
  const { grades, coefs, settings, set } = useStore();
  const [view, setView] = useState<'subject' | 'date'>('subject');
  const shown = grades.filter((g) => (semesterOf(g.code) ?? settings.semester) === settings.semester);
  const subjects = subjectAverages(shown);
  const hasCoefs = subjects.some((x) => coefs[x.code]?.some((c) => c > 0));

  const row = (g: Grade, withSubject: boolean) => (
    <Pressable key={g.id} accessibilityRole="button" onPress={() => router.push({ pathname: '/note', params: { id: g.id } })} style={s.row}>
      <View style={{ flex: 1 }}>
        {withSubject ? <Text style={s.subject}>{g.subject.toUpperCase()}</Text> : null}
        <Text style={s.title}>{g.title || 'Évaluation'}</Text>
        <Text style={s.small}>{shortDay(g.date)} · coef. {String(g.coef).replace('.', ',')}</Text>
      </View>
      <Text style={s.value}>{fmt(g.value)}<Text style={s.small}>/{g.outOf}</Text></Text>
    </Pressable>
  );

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header title="Notes" subtitle={`Semestre ${settings.semester}`} right={<>
        <IconBtn name="options-outline" label="Coefficients des UE" onPress={() => router.push('/coefs')} />
        <IconBtn name="add" label="Ajouter une note" onPress={() => router.push('/note')} />
      </>} />
      <ScrollView contentContainerStyle={{ padding: 12, gap: 12 }}>
        <Segments value={settings.semester} onChange={(semester) => set('settings', (p) => ({ ...p, semester }))}
          options={[{ value: 1 as 1 | 2, label: 'Semestre 1' }, { value: 2 as 1 | 2, label: 'Semestre 2' }]} />
        <Segments value={view} onChange={setView}
          options={[{ value: 'subject', label: 'Par matière' }, { value: 'date', label: 'Par date' }]} />
        {subjects.length ? (
          <View style={s.box}>
            <View style={s.avg}>
              <Text style={s.avgLabel}>Moyenne indicative</Text>
              <Text style={s.avgValue}>{fmt(overall(subjects))}</Text>
            </View>
            {hasCoefs ? (
              <View style={{ flexDirection: 'row' }}>
                {UE.map((u) => (
                  <View key={u} style={s.ue}>
                    <Text style={s.small}>UE {u + 1}</Text>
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
        ) : <Empty text="Aucune note ce semestre. Appuie sur + pour en ajouter une." />}

        {view === 'subject'
          ? subjects.map((x) => (
            <View key={x.code} style={s.box}>
              <View style={[s.head, { borderLeftColor: subjectColor(x.subject) }]}>
                <Text style={[s.subject, { flex: 1 }]}>{x.subject.toUpperCase()} · {x.code}</Text>
                <Text style={s.value}>{fmt(x.average)}</Text>
              </View>
              {[...x.grades].sort((a, b) => b.date.localeCompare(a.date)).map((g) => row(g, false))}
            </View>
          ))
          : shown.length
            ? <View style={s.box}>{[...shown].sort((a, b) => b.date.localeCompare(a.date)).map((g) => row(g, true))}</View>
            : null}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  box: { backgroundColor: C.card, borderRadius: 10, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, borderColor: C.line },
  avg: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 14, backgroundColor: C.greenSoft },
  avgLabel: { fontSize: 15, fontWeight: '600', color: C.greenDark },
  avgValue: { fontSize: 22, fontWeight: '700', color: C.greenDark },
  ue: { flex: 1, alignItems: 'center', padding: 10 },
  ueValue: { fontSize: 17, fontWeight: '700', color: C.text },
  hint: { color: C.green, padding: 13, fontSize: 14, textAlign: 'center' },
  head: { flexDirection: 'row', alignItems: 'center', borderLeftWidth: 5, padding: 11, backgroundColor: '#F8FAFA' },
  subject: { fontSize: 13, fontWeight: '700', color: C.text },
  row: { flexDirection: 'row', alignItems: 'center', padding: 11, paddingLeft: 16, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.line },
  title: { fontSize: 15, color: C.text },
  small: { fontSize: 12, color: C.muted },
  value: { fontSize: 17, fontWeight: '700', color: C.text },
});
