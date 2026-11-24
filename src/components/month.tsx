import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { addDays, dayKey, DAYS, fromKey, mondayOf, MONTHS } from '@/lib/dates';
import { makeStyles, useTheme } from '@/theme';
import { IconBtn } from './ui';

/** Calendrier mensuel ; `marked` affiche un point sous les jours concernés. */
export function Month({ value, onChange, marked }: {
  value: string; onChange: (day: string) => void; marked?: Set<string>;
}) {
  const s = useStyles();
  const C = useTheme();
  const [first, setFirst] = useState(() => `${value.slice(0, 7)}-01`);
  const start = mondayOf(first);
  const d = fromKey(first);
  const move = (n: number) => setFirst(dayKey(new Date(d.getFullYear(), d.getMonth() + n, 1)));
  const today = dayKey(Date.now());
  return (
    <View style={s.box}>
      <View style={s.head}>
        <IconBtn name="chevron-back" label="Mois précédent" color={C.green} onPress={() => move(-1)} />
        <Text style={s.title}>{MONTHS[d.getMonth()]} {d.getFullYear()}</Text>
        <IconBtn name="chevron-forward" label="Mois suivant" color={C.green} onPress={() => move(1)} />
      </View>
      <View style={{ flexDirection: 'row' }}>
        {Array.from({ length: 7 }, (_, i) => (
          <Text key={i} style={s.dow}>{DAYS[(i + 1) % 7].slice(0, 3)}.</Text>
        ))}
      </View>
      {Array.from({ length: 6 }, (_, w) => (
        <View key={w} style={{ flexDirection: 'row' }}>
          {Array.from({ length: 7 }, (_, i) => {
            const k = addDays(start, w * 7 + i);
            const on = k === value;
            return (
              <Pressable key={k} accessibilityRole="button" accessibilityLabel={k} onPress={() => onChange(k)} style={[s.day, on && { backgroundColor: C.fill }]}>
                <Text style={[
                  { color: C.text, fontSize: 15 },
                  k.slice(0, 7) !== first.slice(0, 7) && { color: C.faint },
                  k === today && { color: C.green, fontWeight: '700' },
                  on && { color: '#fff', fontWeight: '700' },
                ]}>{fromKey(k).getDate()}</Text>
                <View style={[s.dot, marked?.has(k) && { backgroundColor: on ? '#fff' : C.green }]} />
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const useStyles = makeStyles((C) => ({
  box: { backgroundColor: C.card, borderRadius: 10, padding: 8, borderWidth: 1, borderColor: C.line },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: 16, fontWeight: '700', color: C.text },
  dow: { flex: 1, textAlign: 'center', fontSize: 12, fontWeight: '600', color: C.muted, paddingVertical: 6 },
  day: { flex: 1, height: 40, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 4, height: 4, borderRadius: 2, marginTop: 2 },
}));
