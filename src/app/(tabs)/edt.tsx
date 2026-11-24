import { useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Month } from '@/components/month';
import { Empty, Header, IconBtn, LessonRow } from '@/components/ui';
import { addDays, dayKey, DAYS, fromKey, longDay, mondayOf } from '@/lib/dates';
import { useStore } from '@/store';
import { C } from '@/theme';

export default function Timetable() {
  const { lessons, today, now, syncing, syncError, refresh } = useStore();
  const [day, setDay] = useState(today);
  const [open, setOpen] = useState(false);
  const byDay = useMemo(() => {
    const m = new Map<string, typeof lessons>();
    for (const l of lessons) {
      const k = dayKey(l.start);
      m.set(k, [...(m.get(k) ?? []), l]);
    }
    return m;
  }, [lessons]);
  const marked = useMemo(() => new Set(byDay.keys()), [byDay]);
  const monday = mondayOf(day);
  const list = byDay.get(day) ?? [];

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header
        title="Emploi du temps"
        subtitle={longDay(day)}
        right={<>
          <IconBtn name="today-outline" label="Aujourd'hui" onPress={() => { setDay(today); setOpen(false); }} />
          <IconBtn name={open ? 'chevron-up' : 'calendar-outline'} label="Choisir une date" onPress={() => setOpen(!open)} />
        </>}
      />
      <View style={s.week}>
        <IconBtn name="chevron-back" label="Semaine précédente" color={C.green} onPress={() => setDay(addDays(day, -7))} />
        {Array.from({ length: 6 }, (_, i) => {
          const k = addDays(monday, i);
          const on = k === day;
          return (
            <Pressable key={k} accessibilityRole="button" accessibilityLabel={longDay(k)} onPress={() => setDay(k)} style={[s.day, on && { backgroundColor: C.green }]}>
              <Text style={[s.dow, on && { color: '#fff' }]}>{DAYS[fromKey(k).getDay()].slice(0, 3)}.</Text>
              <Text style={[s.num, k === today && { color: C.green }, on && { color: '#fff' }]}>{fromKey(k).getDate()}</Text>
              <View style={[s.dot, marked.has(k) && { backgroundColor: on ? '#fff' : C.green }]} />
            </Pressable>
          );
        })}
        <IconBtn name="chevron-forward" label="Semaine suivante" color={C.green} onPress={() => setDay(addDays(day, 7))} />
      </View>
      {open ? <View style={{ padding: 10 }}><Month key={day} value={day} marked={marked} onChange={(k) => { setDay(k); setOpen(false); }} /></View> : null}
      <ScrollView refreshControl={<RefreshControl refreshing={syncing} onRefresh={refresh} colors={[C.green]} tintColor={C.green} />}>
        {syncError ? <Text style={{ color: C.red, padding: 12 }}>{syncError}</Text> : null}
        {list.length ? list.map((l, i) => {
          const gap = i ? Math.round((l.start - list[i - 1].end) / 60000) : 0;
          return (
            <View key={l.uid}>
              {gap >= 30 ? (
                <View style={s.gap}><Text style={{ color: C.muted, fontSize: 13 }}>
                  Pause · {Math.floor(gap / 60) ? `${Math.floor(gap / 60)} h ` : ''}{gap % 60 ? `${gap % 60} min` : ''}
                </Text></View>
              ) : null}
              <LessonRow lesson={l} now={now} />
            </View>
          );
        }) : <Empty text="Pas de cours ce jour" />}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  week: { flexDirection: 'row', backgroundColor: C.card, paddingVertical: 6, alignItems: 'center', borderBottomWidth: 1, borderBottomColor: C.line },
  day: { flex: 1, alignItems: 'center', paddingVertical: 5, borderRadius: 8 },
  dow: { fontSize: 12, color: C.muted },
  num: { fontSize: 17, fontWeight: '700', color: C.text },
  dot: { width: 4, height: 4, borderRadius: 2, marginTop: 2 },
  gap: { paddingVertical: 11, alignItems: 'center' },
});
