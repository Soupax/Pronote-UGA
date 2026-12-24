import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { dayKey, DAYS, fromKey, longDay, time } from '@/lib/dates';
import type { Lesson } from '@/lib/types';
import { makeStyles, subjectColor, useDark, useTheme } from '@/theme';
import { IconBtn } from './ui';

const GUTTER = 52; // colonne des heures
const MIN_SCALE = 0.85; // pixels par minute : en dessous, la grille défile

const minutes = (ms: number) => {
  const d = new Date(ms);
  return d.getHours() * 60 + d.getMinutes();
};

type Placed = { lesson: Lesson; col: number; cols: number };

/** Cours qui se chevauchent : côte à côte, chacun dans sa sous-colonne. */
function place(list: Lesson[]): Placed[] {
  const out: Placed[] = [];
  let group: Placed[] = [];
  let ends: number[] = [];
  let groupEnd = 0;
  const close = () => {
    for (const p of group) p.cols = ends.length;
    group = [];
    ends = [];
    groupEnd = 0;
  };
  for (const lesson of [...list].sort((a, b) => a.start - b.start || b.end - a.end)) {
    if (group.length && lesson.start >= groupEnd) close();
    let col = ends.findIndex((e) => e <= lesson.start);
    if (col < 0) col = ends.push(lesson.end) - 1;
    else ends[col] = lesson.end;
    const p = { lesson, col, cols: 1 };
    group.push(p);
    out.push(p);
    groupEnd = Math.max(groupEnd, lesson.end);
  }
  close();
  return out;
}

/** Semaine en colonnes, à l'échelle des horaires : la vue de l'emploi du temps sur ordinateur. */
export function WeekView({ days, byDay, today, now }: {
  days: string[]; byDay: Map<string, Lesson[]>; today: string; now: number;
}) {
  const s = useStyles();
  const C = useTheme();
  const dark = useDark();
  const [height, setHeight] = useState(0);
  const [open, setOpen] = useState<Lesson | null>(null);

  const lessons = useMemo(() => days.flatMap((k) => byDay.get(k) ?? []), [days, byDay]);
  // De 8 h à 18 h au moins, élargi aux cours de la semaine.
  const from = Math.min(8, ...lessons.map((l) => Math.floor(minutes(l.start) / 60)));
  const to = Math.max(18, ...lessons.map((l) => Math.ceil(minutes(l.end) / 60)));
  const hours = Array.from({ length: to - from + 1 }, (_, i) => from + i);
  const span = (to - from) * 60;
  const scale = Math.max(MIN_SCALE, (height - 14) / span || MIN_SCALE);
  const y = (m: number) => (m - from * 60) * scale;

  return (
    <View style={{ flex: 1 }}>
      <View style={s.head}>
        <View style={{ width: GUTTER }} />
        {days.map((k) => {
          const d = fromKey(k);
          const on = k === today;
          return (
            <View key={k} style={s.headCell}>
              <Text style={[s.dow, on && { color: C.green }]}>{DAYS[d.getDay()].slice(0, 3)}.</Text>
              <View style={[s.num, on && { backgroundColor: C.fill }]}>
                <Text style={[s.numText, on && { color: '#fff' }]}>{d.getDate()}</Text>
              </View>
            </View>
          );
        })}
      </View>
      <View style={{ flex: 1 }} onLayout={(e) => setHeight(e.nativeEvent.layout.height)}>
        <ScrollView contentContainerStyle={{ height: span * scale + 14 }}>
          <View style={{ flexDirection: 'row', flex: 1, paddingTop: 7 }}>
            <View style={{ width: GUTTER }}>
              {hours.map((h) => (
                <Text key={h} style={[s.hour, { top: y(h * 60) - 8 }]}>{h} h</Text>
              ))}
            </View>
            {days.map((k) => {
              const list = place(byDay.get(k) ?? []);
              const nowLine = k === today && minutes(now) >= from * 60 && minutes(now) <= to * 60;
              return (
                <View key={k} style={[s.col, k === today && { backgroundColor: C.greenSoft + (dark ? '80' : '99') }]}>
                  {hours.map((h) => <View key={h} style={[s.line, { top: y(h * 60) }]} />)}
                  {list.map(({ lesson: l, col, cols }) => {
                    const top = y(minutes(l.start));
                    const h = Math.max(20, (l.end - l.start) / 60000 * scale - 3);
                    const color = subjectColor(l.subject);
                    const current = now >= l.start && now < l.end;
                    const tag = [l.kind, l.detail].filter((x) => x && x !== 'Cours').join(' · ');
                    const exam = l.kind === 'Examen';
                    return (
                      <Pressable key={l.uid} accessibilityRole="button"
                        accessibilityLabel={`${l.subject}, ${time(l.start)} à ${time(l.end)}${l.room ? `, ${l.room}` : ''}`}
                        onPress={() => setOpen(l)}
                        style={[s.block, { top, height: h, left: `${(col / cols) * 100}%`, width: `${100 / cols}%` }]}>
                        <View style={[
                          s.blockIn,
                          { borderLeftColor: color, backgroundColor: color + (dark ? '38' : '24') },
                          exam && { borderColor: C.red, borderWidth: 1, borderLeftWidth: 4 },
                          current && { borderColor: C.green, borderWidth: 2, borderLeftWidth: 4 },
                          l.end < now && { opacity: 0.55 },
                        ]}>
                          <Text style={s.title} numberOfLines={h > 62 ? 2 : 1}>{l.subject}</Text>
                          {h > 36 ? (
                            <Text style={[s.small, exam && { color: C.red, fontWeight: '700' }]} numberOfLines={1}>
                              {time(l.start)} – {time(l.end)}{tag ? ` · ${tag}` : ''}
                            </Text>
                          ) : null}
                          {h > 54 && l.room ? <Text style={s.small} numberOfLines={1}>{l.room}</Text> : null}
                          {h > 72 && l.teacher ? <Text style={s.small} numberOfLines={1}>{l.teacher}</Text> : null}
                        </View>
                      </Pressable>
                    );
                  })}
                  {nowLine ? (
                    <View pointerEvents="none" style={[s.now, { top: y(minutes(now)) - 1, backgroundColor: C.red }]}>
                      <View style={[s.nowDot, { backgroundColor: C.red }]} />
                    </View>
                  ) : null}
                </View>
              );
            })}
          </View>
        </ScrollView>
        {!lessons.length ? (
          <View pointerEvents="none" style={s.emptyBox}>
            <Text style={s.empty}>Pas de cours cette semaine</Text>
          </View>
        ) : null}
      </View>
      <Modal visible={!!open} transparent animationType="fade" onRequestClose={() => setOpen(null)}>
        <Pressable style={s.backdrop} onPress={() => setOpen(null)} accessibilityLabel="Fermer">
          {open ? (
            <Pressable style={s.sheet} onPress={() => {}}>
              <View style={[s.sheetHead, { borderLeftColor: subjectColor(open.subject) }]}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={s.sheetTitle}>{open.subject}</Text>
                  {open.fullName && open.fullName !== open.subject ? <Text style={s.small}>{open.fullName}</Text> : null}
                </View>
                <IconBtn name="close" label="Fermer" color={C.muted} onPress={() => setOpen(null)} />
              </View>
              {[
                ['time-outline', `${longDay(dayKey(open.start))}, ${time(open.start)} – ${time(open.end)}`],
                ['pricetag-outline', [open.kind, open.detail].filter((x) => x && x !== 'Cours').join(' · ')],
                ['location-outline', open.room],
                ['person-outline', open.teacher],
                ['code-outline', open.code],
              ].filter(([, v]) => v).map(([icon, v]) => (
                <View key={icon} style={s.sheetRow}>
                  <Ionicons name={icon as 'time-outline'} size={18} color={C.green} />
                  <Text style={s.sheetText} selectable>{v}</Text>
                </View>
              ))}
            </Pressable>
          ) : null}
        </Pressable>
      </Modal>
    </View>
  );
}

const useStyles = makeStyles((C) => ({
  head: { flexDirection: 'row', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.line, paddingVertical: 6 },
  headCell: { flex: 1, alignItems: 'center', gap: 2 },
  dow: { fontSize: 12, fontWeight: '600', color: C.muted, textTransform: 'uppercase' },
  num: { minWidth: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  numText: { fontSize: 17, fontWeight: '700', color: C.text },
  hour: { position: 'absolute', right: 8, fontSize: 11, color: C.muted },
  col: { flex: 1, borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: C.line },
  line: { position: 'absolute', left: 0, right: 0, height: StyleSheet.hairlineWidth, backgroundColor: C.line },
  block: { position: 'absolute', paddingHorizontal: 3 },
  blockIn: { flex: 1, borderLeftWidth: 4, borderRadius: 6, paddingHorizontal: 7, paddingVertical: 4, overflow: 'hidden', gap: 1 },
  title: { fontSize: 13, fontWeight: '700', color: C.text },
  small: { fontSize: 12, color: C.muted },
  now: { position: 'absolute', left: 0, right: 0, height: 2 },
  nowDot: { position: 'absolute', left: -4, top: -3, width: 8, height: 8, borderRadius: 4 },
  emptyBox: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center' },
  empty: { color: C.muted, fontSize: 15, backgroundColor: C.card, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 8 },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  sheet: { width: '100%', maxWidth: 440, backgroundColor: C.card, borderRadius: 12, paddingBottom: 10, overflow: 'hidden' },
  sheetHead: { flexDirection: 'row', alignItems: 'center', gap: 8, borderLeftWidth: 6, paddingLeft: 14, paddingRight: 6, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.line },
  sheetTitle: { fontSize: 18, fontWeight: '700', color: C.text },
  sheetRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 8 },
  sheetText: { flex: 1, fontSize: 15, color: C.text },
}));
