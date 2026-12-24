import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { Button, Field } from './ui';
import { semesterOf } from '@/lib/grades';
import { useStore, useSubjects, type Subject } from '@/store';
import { makeStyles, subjectColor, useTheme } from '@/theme';

/** Matières du semestre choisi (et celles sans semestre, comme RC03). */
export function SubjectPicker({ value, onChange, official = false }: {
  value: Subject | null; onChange: (s: Subject) => void; official?: boolean;
}) {
  const s = useStyles();
  const C = useTheme();
  const { settings } = useStore();
  const [custom, setCustom] = useState(false);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const known = useSubjects(official);
  const all = value && !known.some((x) => x.code === value.code) ? [value, ...known] : known;
  const list = all.filter((x) => {
    const sem = semesterOf(x.code);
    return sem === null || sem === settings.semester || x.code === value?.code;
  });
  return (
    <View style={{ gap: 6 }}>
      <Text style={s.label}>Matière (semestre {settings.semester})</Text>
      {list.length ? null : <Text style={s.label}>Aucune matière : actualise l’emploi du temps.</Text>}
      <ScrollView nestedScrollEnabled style={s.list} keyboardShouldPersistTaps="handled">
        {list.map((x) => {
          const on = x.code === value?.code;
          return (
            <Pressable key={x.code} accessibilityRole="radio" accessibilityState={{ selected: on }} onPress={() => onChange(x)} style={[s.row, on && { backgroundColor: C.greenSoft }]}>
              <View style={[s.bar, { backgroundColor: subjectColor(x.subject) }]} />
              <Text style={[s.text, on && { fontWeight: '700' }]}>{x.subject}</Text>
              <Text style={s.code}>{x.code}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
      {custom ? (
        <View style={{ gap: 8 }}>
          <Field label="Code" value={code} onChangeText={setCode} placeholder="Ex. R101" autoCapitalize="characters" />
          <Field label="Nom de la matière" value={name} onChangeText={setName} />
          <Button label="Utiliser cette matière" onPress={() => {
            const c = code.replace(/[\s.]/g, '').toUpperCase().replace('É', 'E').replace(/^SAE(\d)0(\d)$/, 'SAE$1$2');
            if (!c || !name.trim()) return;
            onChange(all.find((x) => x.code === c) ?? { code: c, subject: name.trim() });
            setCustom(false);
          }} />
        </View>
      ) : (
        <Pressable accessibilityRole="button" onPress={() => setCustom(true)} style={{ paddingVertical: 10 }}>
          <Text style={{ color: C.green, fontWeight: '600' }}>+ Autre matière (déjà terminée, absente de l’EDT…)</Text>
        </Pressable>
      )}
    </View>
  );
}

const useStyles = makeStyles((C) => ({
  label: { fontSize: 13, fontWeight: '600', color: C.muted },
  list: { maxHeight: 190, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44, paddingRight: 12 },
  bar: { width: 5, alignSelf: 'stretch' },
  text: { flex: 1, fontSize: 15, color: C.text },
  code: { fontSize: 12, color: C.muted },
}));
