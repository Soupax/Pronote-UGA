import { useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';

import { DayPager } from '@/components/day-pager';
import { Month } from '@/components/month';
import { DayLessons, Empty, Header, IconBtn } from '@/components/ui';
import { addDays, dayKey, DAYS, fromKey, longDay, mondayOf } from '@/lib/dates';
import { useStore } from '@/store';
import { makeStyles, useTheme } from '@/theme';

const WEEKS = 60; // semaines accessibles avant et après

export default function Timetable() {
  const s = useStyles();
  const C = useTheme();
  const { lessons, today, now, syncing, syncError, refresh } = useStore();
  const [picked, setDay] = useState<string | null>(null); // null : aujourd'hui, même après minuit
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
  // Un jour par page ; samedi et dimanche n'apparaissent que s'il y a cours.
  const days = useMemo(() => {
    const first = addDays(mondayOf(today), -7 * WEEKS);
    return Array.from({ length: 14 * WEEKS }, (_, i) => addDays(first, i))
      .filter((k) => fromKey(k).getDay() % 6 !== 0 || marked.has(k));
  }, [today, marked]);
  const wanted = picked ?? today;
  const found = days.findIndex((k) => k >= wanted); // week-end sans cours : lundi
  const index = found < 0 ? days.length - 1 : found;
  const day = days[index];
  const monday = mondayOf(day);
  const week = days.filter((k) => k >= monday && k < addDays(monday, 7));

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header
        title="Emploi du temps"
        subtitle={longDay(day)}
        right={<>
          <IconBtn name="today-outline" label="Aujourd'hui" onPress={() => { setDay(null); setOpen(false); }} />
          <IconBtn name={open ? 'chevron-up' : 'calendar-outline'} label="Choisir une date" onPress={() => setOpen(!open)} />
        </>}
      />
      <View style={s.week}>
        <IconBtn name="chevron-back" label="Semaine précédente" color={C.green} onPress={() => setDay(addDays(day, -7))} />
        {week.map((k) => {
          const on = k === day;
          return (
            <Pressable key={k} accessibilityRole="button" accessibilityLabel={longDay(k)} onPress={() => setDay(k)} style={[s.day, on && { backgroundColor: C.fill }]}>
              <Text style={[s.dow, on && { color: '#fff' }]}>{DAYS[fromKey(k).getDay()].slice(0, 3)}.</Text>
              <Text style={[s.num, k === today && { color: C.green }, on && { color: '#fff' }]}>{fromKey(k).getDate()}</Text>
              <View style={[s.dot, marked.has(k) && { backgroundColor: on ? '#fff' : C.green }]} />
            </Pressable>
          );
        })}
        <IconBtn name="chevron-forward" label="Semaine suivante" color={C.green} onPress={() => setDay(addDays(day, 7))} />
      </View>
      {open ? <View style={{ padding: 10 }}><Month key={day} value={day} marked={marked} onChange={(k) => { setDay(k); setOpen(false); }} /></View> : null}
      <DayPager
        keys={days}
        index={index}
        onIndex={(i) => setDay(days[i] === today ? null : days[i])}
        render={(k) => {
          const list = byDay.get(k) ?? [];
          return (
            <ScrollView refreshControl={<RefreshControl refreshing={syncing} onRefresh={refresh} colors={[C.green]} tintColor={C.green} />}>
              {syncError ? <Text style={{ color: C.red, padding: 12 }}>{syncError}</Text> : null}
              {list.length ? <DayLessons lessons={list} now={now} /> : <Empty text="Pas de cours ce jour" />}
            </ScrollView>
          );
        }}
      />
    </View>
  );
}

const useStyles = makeStyles((C) => ({
  week: { flexDirection: 'row', backgroundColor: C.card, paddingVertical: 6, alignItems: 'center', borderBottomWidth: 1, borderBottomColor: C.line },
  day: { flex: 1, alignItems: 'center', paddingVertical: 5, borderRadius: 8 },
  dow: { fontSize: 12, color: C.muted },
  num: { fontSize: 17, fontWeight: '700', color: C.text },
  dot: { width: 4, height: 4, borderRadius: 2, marginTop: 2 },
}));
