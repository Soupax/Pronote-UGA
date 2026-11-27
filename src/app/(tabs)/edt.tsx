import { useCallback, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import { DayPager } from '@/components/day-pager';
import { Month } from '@/components/month';
import { DayLessons, Empty, Header, IconBtn, RefreshBtn } from '@/components/ui';
import { WeekView } from '@/components/week-view';
import { addDays, dayKey, DAYS, fromKey, longDay, mondayOf, MONTHS } from '@/lib/dates';
import { useWide } from '@/lib/layout';
import { useArrowKeys } from '@/lib/use-keys';
import { useStore } from '@/store';
import { makeStyles, useTheme } from '@/theme';

const WEEKS = 60; // semaines accessibles avant et après

/** « du 24 au 28 novembre », ou « du 30 novembre au 4 décembre ». */
function weekLabel(first: string, last: string): string {
  const a = fromKey(first), b = fromKey(last);
  const start = a.getMonth() === b.getMonth() ? `${a.getDate()}` : `${a.getDate()} ${MONTHS[a.getMonth()]}`;
  return `Semaine du ${start} au ${b.getDate()} ${MONTHS[b.getMonth()]}`;
}

export default function Timetable() {
  const s = useStyles();
  const C = useTheme();
  const wide = useWide(); // ordinateur : la semaine entière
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

  // Flèches du clavier : semaine sur grand écran, jour sinon.
  const step = useCallback((n: number) => {
    if (wide) return setDay(addDays(day, 7 * n));
    const k = days[index + n];
    if (k) setDay(k === today ? null : k);
  }, [wide, day, days, index, today]);
  useArrowKeys(useCallback(() => step(-1), [step]), useCallback(() => step(1), [step]));

  const pick = (k: string) => {
    setDay(k);
    setOpen(false);
  };
  const month = open ? <Month key={day} value={day} marked={marked} onChange={pick} /> : null;

  if (wide) {
    return (
      <View style={{ flex: 1, backgroundColor: C.bg }}>
        <Header
          title="Emploi du temps"
          subtitle={week.length ? weekLabel(week[0], week[week.length - 1]) : longDay(day)}
          right={<>
            <IconBtn name="chevron-back" label="Semaine précédente" onPress={() => step(-1)} />
            <IconBtn name="today-outline" label="Aujourd'hui" onPress={() => { setDay(null); setOpen(false); }} />
            <IconBtn name="chevron-forward" label="Semaine suivante" onPress={() => step(1)} />
            <IconBtn name={open ? 'chevron-up' : 'calendar-outline'} label="Choisir une date" onPress={() => setOpen(!open)} />
            <RefreshBtn busy={syncing} onPress={() => void refresh()} />
          </>}
        />
        {syncError ? <Text style={s.error}>{syncError}</Text> : null}
        <View style={s.grid}>
          <WeekView days={week} byDay={byDay} today={today} now={now} />
        </View>
        {open ? (
          <>
            <Pressable style={StyleSheet.absoluteFill} accessibilityLabel="Fermer le calendrier" onPress={() => setOpen(false)} />
            <View style={s.popover}>{month}</View>
          </>
        ) : null}
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header
        title="Emploi du temps"
        subtitle={longDay(day)}
        right={<>
          <IconBtn name="today-outline" label="Aujourd'hui" onPress={() => { setDay(null); setOpen(false); }} />
          <IconBtn name={open ? 'chevron-up' : 'calendar-outline'} label="Choisir une date" onPress={() => setOpen(!open)} />
          <RefreshBtn busy={syncing} onPress={() => void refresh()} />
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
      {month ? <View style={{ padding: 10 }}>{month}</View> : null}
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
  error: { color: C.red, backgroundColor: C.redSoft, paddingHorizontal: 16, paddingVertical: 10 },
  grid: { flex: 1, margin: 14, backgroundColor: C.card, borderRadius: 10, borderWidth: StyleSheet.hairlineWidth, borderColor: C.line, overflow: 'hidden' },
  popover: {
    position: 'absolute', top: 70, right: 14, width: 360,
    shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, borderRadius: 10,
  },
}));
