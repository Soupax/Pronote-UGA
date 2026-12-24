import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import { DayPager } from '@/components/day-pager';
import { Month } from '@/components/month';
import { DayLessons, Empty, Fab, Header, IconBtn, PronoteSelector, RefreshBtn } from '@/components/ui';
import { WeekView } from '@/components/week-view';
import { addDays, dayKey, fromKey, isoWeek, longDay, mondayOf, pronoteDay, pronoteWeekRange } from '@/lib/dates';
import { readHomeEdtRequest } from '@/lib/edt-navigation';
import { useWide } from '@/lib/layout';
import { useArrowKeys } from '@/lib/use-keys';
import { useStore } from '@/store';
import { makeStyles, useTheme } from '@/theme';

const WEEKS = 60; // semaines accessibles avant et après

export default function Timetable() {
  const s = useStyles();
  const C = useTheme();
  const wide = useWide(); // ordinateur : la semaine entière
  const { lessons, today, now, syncing, syncErrors, refresh } = useStore();
  const [picked, setDay] = useState<string | null>(null); // null : aujourd'hui, même après minuit
  const [open, setOpen] = useState(false);
  const params = useLocalSearchParams<{ date?: string; from?: string }>();
  const { fromHome, day: requestedDay } = readHomeEdtRequest(params);

  // « Tout voir » transmet le jour de l'accueil une seule fois. Effacer les paramètres
  // permet de demander à nouveau le même jour après l'avoir changé dans l'EDT.
  useEffect(() => {
    if (!fromHome) return;
    if (requestedDay) setDay(requestedDay === today ? null : requestedDay);
    setOpen(false);
    router.setParams({ date: undefined, from: undefined });
  }, [fromHome, requestedDay, today]);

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
    const range = week.length ? `Semaine ${isoWeek(day)} · ${pronoteWeekRange(week[0], week[week.length - 1])}` : longDay(day);
    return (
      <View style={{ flex: 1, backgroundColor: C.bg }}>
        <Header
          title="Emploi du temps"
          underTabBar
          right={<>
            <IconBtn name="today-outline" label="Aujourd'hui" onPress={() => { setDay(null); setOpen(false); }} />
            <IconBtn name={open ? 'chevron-up' : 'calendar-outline'} label="Choisir une date" onPress={() => setOpen(!open)} />
            <RefreshBtn busy={syncing} onPress={() => void refresh()} />
          </>}
        />
        <View style={s.controlBar}>
          <PronoteSelector
            label={range}
            onPrev={() => step(-1)}
            onNext={() => step(1)}
            onPress={() => setOpen(!open)}
          />
        </View>
        {syncErrors.ade ? <Text style={s.error}>{syncErrors.ade}</Text> : null}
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
        underTabBar
        right={<RefreshBtn busy={syncing} onPress={() => void refresh()} />}
      />
      <View style={s.controlBar}>
        <PronoteSelector
          label={pronoteDay(day)}
          onPrev={() => step(-1)}
          onNext={() => step(1)}
          onPress={() => setOpen(!open)}
        />
      </View>
      {month ? <View style={s.monthWrap}>{month}</View> : null}
      <View style={s.weekBar}>
        <Text style={s.weekTitle}>Semaine {isoWeek(day)}</Text>
      </View>
      <DayPager
        keys={days}
        index={index}
        onIndex={(i) => setDay(days[i] === today ? null : days[i])}
        render={(k) => {
          const list = byDay.get(k) ?? [];
          return (
            <ScrollView
              style={{ flex: 1, backgroundColor: C.card }}
              contentContainerStyle={{ paddingBottom: 92 }}
              refreshControl={<RefreshControl refreshing={syncing} onRefresh={refresh} colors={[C.green]} tintColor={C.green} />}>
              {syncErrors.ade ? <Text style={s.error}>{syncErrors.ade}</Text> : null}
              {list.length ? <DayLessons lessons={list} now={now} /> : <Empty icon="calendar-outline" text="Pas de cours ce jour" />}
            </ScrollView>
          );
        }}
      />
      <Fab
        icon={picked && picked !== today ? 'today-outline' : 'calendar-outline'}
        label={picked && picked !== today ? "Revenir à aujourd'hui" : 'Ouvrir le calendrier'}
        onPress={() => {
          if (picked && picked !== today) {
            setDay(null);
            setOpen(false);
          } else {
            setOpen((v) => !v);
          }
        }}
      />
    </View>
  );
}

const useStyles = makeStyles((C) => ({
  controlBar: {
    backgroundColor: C.tabBg,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.line,
  },
  monthWrap: { backgroundColor: C.bg, padding: 10 },
  weekBar: {
    backgroundColor: C.card,
    paddingTop: 10,
    paddingBottom: 4,
    alignItems: 'center',
  },
  weekTitle: { fontSize: 15, fontWeight: '700', color: C.text },
  error: { color: C.red, backgroundColor: C.redSoft, paddingHorizontal: 16, paddingVertical: 10 },
  grid: { flex: 1, margin: 14, backgroundColor: C.card, borderRadius: 10, borderWidth: StyleSheet.hairlineWidth, borderColor: C.line, overflow: 'hidden' },
  popover: {
    position: 'absolute', top: 148, right: 18, width: 360,
    shadowColor: '#000', shadowOpacity: 0.22, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, borderRadius: 10,
  },
}));
