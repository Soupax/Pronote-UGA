import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Card, DayLessons, Empty, Header, HomeworkRow, IconBtn, RefreshBtn, type IconName } from '@/components/ui';
import { Logo } from '@/components/logo';
import { alert } from '@/lib/alert';
import { addDays, dayKey, longDay, shortDay, time } from '@/lib/dates';
import { startMailWatch } from '@/lib/mail-watch';
import { fmt } from '@/lib/grades';
import { page, useWide } from '@/lib/layout';
import { useStore } from '@/store';
import { makeStyles, subjectColor, useTheme } from '@/theme';

const browse = (url: string) => void WebBrowser.openBrowserAsync(url).catch(() => alert('Page inaccessible', 'Aucun navigateur n’a pu l’ouvrir.'));

const SERVICES: { name: string; icon: IconName; open: () => void }[] = [
  {
    name: 'Impression',
    icon: 'print-outline',
    open: () => browse('https://impression.univ-grenoble-alpes.fr/user'),
  },
  { name: 'Webmail', icon: 'mail-outline', open: () => router.push('/mail') },
  {
    name: 'Intranet IUT',
    icon: 'business-outline',
    open: () => browse('https://intranet.iut-valence.fr/'),
  },
];

export default function Home() {
  const s = useStyles();
  const C = useTheme();
  const wide = useWide(); // ordinateur : deux colonnes, logo et réglages dans la barre latérale
  const { lessons, homework, grades, settings, today, now, syncing, syncError, syncedAt, refresh, set, wantMoodle, clearWantMoodle } = useStore();
  // Suite du premier démarrage : cet écran n'existe qu'une fois la configuration faite.
  useEffect(() => {
    if (!wantMoodle) return;
    clearWantMoodle();
    router.push('/moodle');
  }, [wantMoodle, clearWantMoodle]);

  useEffect(() => startMailWatch(() => router.navigate('/mail')), []);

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

  const timetable = (
    <Card title={`Emploi du temps · ${dayLabel}`} icon="calendar-outline" onPress={() => router.navigate('/edt')}>
      {next
        ? <DayLessons lessons={dayLessons} now={now} />
        : <Empty text={syncing ? 'Chargement…' : 'Aucun cours à venir'} />}
    </Card>
  );
  const work = (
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
  );
  const marks = (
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
  );
  const services = (
    <Card title="Services" icon="apps-outline">
      <View style={s.services}>
        {SERVICES.map((x) => (
          <Pressable key={x.name} accessibilityRole="button" style={s.service} onPress={x.open}>
            <Ionicons name={x.icon} size={26} color={C.green} />
            <Text style={{ color: C.text, fontSize: 13, fontWeight: '600', textAlign: 'center' }}>{x.name}</Text>
          </Pressable>
        ))}
      </View>
    </Card>
  );

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header
        title={`Bonjour ${settings.name} ${settings.lastName}`}
        subtitle={settings.group}
        right={wide ? <RefreshBtn busy={syncing} onPress={() => void refresh()} /> : <>
          <Logo small />
          <RefreshBtn busy={syncing} onPress={() => void refresh()} />
          <IconBtn name="settings-outline" label="Réglages" onPress={() => router.push('/reglages')} />
        </>}
      />
      <ScrollView
        contentContainerStyle={[{ padding: 12, gap: 12 }, wide && { padding: 18, gap: 16 }, page(1180)]}
        refreshControl={<RefreshControl refreshing={syncing} onRefresh={refresh} colors={[C.green]} tintColor={C.green} />}>
        {syncError ? <Text style={s.error}>{syncError}</Text> : null}
        {wide ? (
          <View style={{ flexDirection: 'row', gap: 16, alignItems: 'flex-start' }}>
            <View style={{ flex: 1, gap: 16 }}>{timetable}</View>
            <View style={{ flex: 1, gap: 16 }}>{work}{marks}{services}</View>
          </View>
        ) : <>{timetable}{work}{marks}{services}</>}
        {syncedAt ? <Text style={s.sync}>Emploi du temps actualisé le {shortDay(dayKey(syncedAt))} à {time(syncedAt)}</Text> : null}
        <Text style={s.sync}>Code par Claude · Idée par Alex SOUPA</Text>
      </ScrollView>
    </View>
  );
}

const useStyles = makeStyles((C) => ({
  error: { color: C.red, backgroundColor: C.redSoft, padding: 12, borderRadius: 8 },
  services: { flexDirection: 'row', gap: 10, padding: 12 },
  service: { flex: 1, minHeight: 84, alignItems: 'center', justifyContent: 'center', gap: 4, padding: 6, backgroundColor: C.bg, borderRadius: 8 },
  due: { fontSize: 12, fontWeight: '600', color: C.muted, paddingHorizontal: 13, paddingTop: 9, paddingBottom: 4 },
  grade: { flexDirection: 'row', alignItems: 'center', padding: 11, borderLeftWidth: 5, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.line },
  gradeSubject: { fontSize: 13, fontWeight: '700', color: C.text },
  value: { fontSize: 17, fontWeight: '700', color: C.text },
  sync: { textAlign: 'center', fontSize: 12, color: C.muted },
}));
