import { router } from 'expo-router';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Card, Empty, Header, HomeworkRow, IconBtn, LessonRow } from '@/components/ui';
import { addDays, dayKey, longDay, shortDay, time } from '@/lib/dates';
import { fmt } from '@/lib/grades';
import { useStore } from '@/store';
import { C, subjectColor } from '@/theme';

export default function Home() {
  const { lessons, homework, grades, settings, today, now, syncing, syncError, syncedAt, refresh, set } = useStore();
  // Jour affiché : aujourd'hui tant qu'il reste un cours, sinon le prochain jour de cours.
  const next = lessons.find((l) => l.end > now);
  const day = next ? dayKey(next.start) : today;
  const dayLessons = lessons.filter((l) => dayKey(l.start) === day);
  const dayLabel = day === today ? "aujourd'hui" : day === addDays(today, 1) ? 'demain' : longDay(day);

  const todo = homework
    .filter((h) => !h.done && h.due <= addDays(today, 14))
    .sort((a, b) => a.due.localeCompare(b.due))
    .slice(0, 5);
  const last = [...grades].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 4);

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header
        title={settings.name}
        subtitle={settings.group}
        right={<IconBtn name="settings-outline" label="Réglages" onPress={() => router.push('/reglages')} />}
      />
      <ScrollView
        contentContainerStyle={{ padding: 12, gap: 12 }}
        refreshControl={<RefreshControl refreshing={syncing} onRefresh={refresh} colors={[C.green]} tintColor={C.green} />}>
        {syncError ? <Text style={s.error}>{syncError}</Text> : null}
        <Card title={`Emploi du temps · ${dayLabel}`} icon="calendar-outline" onPress={() => router.navigate('/edt')}>
          {next
            ? dayLessons.map((l) => <LessonRow key={l.uid} lesson={l} now={now} />)
            : <Empty text={syncing ? 'Chargement…' : 'Aucun cours à venir'} />}
        </Card>
        <Card title="Travail à faire" icon="book-outline" onPress={() => router.navigate('/devoirs')}>
          {todo.length ? todo.map((h) => (
            <View key={h.id}>
              <Text style={[s.due, h.due < today && { color: C.red }]}>
                {h.due < today ? 'En retard · ' : 'Pour '}{longDay(h.due)}
              </Text>
              <HomeworkRow item={h} onToggle={() => set('homework', (l) => l.map((x) => x.id === h.id ? { ...x, done: !x.done } : x))} />
            </View>
          )) : <Empty text="Aucun travail à faire pour les 14 prochains jours" />}
        </Card>
        <Card title="Dernières notes" icon="stats-chart-outline" onPress={() => router.navigate('/notes')}>
          {last.length ? last.map((g) => (
            <View key={g.id} style={[s.grade, { borderLeftColor: subjectColor(g.subject) }]}>
              <View style={{ flex: 1 }}>
                <Text style={s.gradeSubject}>{g.subject.toUpperCase()}</Text>
                <Text style={{ color: C.muted, fontSize: 13 }}>{g.title ? `${g.title} · ` : ''}{shortDay(g.date)}</Text>
              </View>
              <Text style={s.value}>{fmt(g.value)}<Text style={{ fontSize: 12, color: C.muted }}>/{g.outOf}</Text></Text>
            </View>
          )) : <Empty text="Aucune note" />}
        </Card>
        {syncedAt ? <Text style={s.sync}>Emploi du temps actualisé le {shortDay(dayKey(syncedAt))} à {time(syncedAt)}</Text> : null}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  error: { color: C.red, backgroundColor: '#FDECEA', padding: 12, borderRadius: 8 },
  due: { fontSize: 12, fontWeight: '600', color: C.muted, paddingHorizontal: 13, paddingTop: 9, paddingBottom: 4 },
  grade: { flexDirection: 'row', alignItems: 'center', padding: 11, borderLeftWidth: 5, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.line },
  gradeSubject: { fontSize: 13, fontWeight: '700', color: C.text },
  value: { fontSize: 17, fontWeight: '700', color: C.text },
  sync: { textAlign: 'center', fontSize: 12, color: C.muted },
});
