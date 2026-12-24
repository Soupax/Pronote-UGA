import { useState } from 'react';
import { Text, View } from 'react-native';

import { FormScreen, useGoBack } from '@/components/form-screen';
import { Button, Field } from '@/components/ui';
import { num, semesterOf, ueCoefs } from '@/lib/grades';
import { UE_NAMES } from '@/lib/s1';
import type { UeCoefs } from '@/lib/types';
import { useStore, useSubjects } from '@/store';
import { useTheme } from '@/theme';

export default function Coefs() {
  const C = useTheme();
  const { coefs, settings, set } = useStore();
  const goBack = useGoBack();
  const subjects = useSubjects(true).filter((x) => (semesterOf(x.code) ?? settings.semester) === settings.semester);
  const [draft, setDraft] = useState<Record<string, string[]>>({});
  const [error, setError] = useState('');
  const cell = (code: string, u: number) =>
    draft[code]?.[u] ?? String(ueCoefs(code, coefs)[u] || '').replace('.', ',');

  const submit = () => {
    const next: Record<string, UeCoefs> = {};
    for (const x of subjects) {
      const row = [0, 1, 2].map((u) => (cell(x.code, u).trim() ? num(cell(x.code, u)) : 0));
      if (row.some((n) => !(n >= 0 && Number.isFinite(n)))) return setError(`Coefficient invalide en ${x.subject}.`);
      next[x.code] = row as UeCoefs;
    }
    set('coefs', (old) => ({ ...old, ...next }));
    goBack();
  };

  return (
    <FormScreen title={`Coefficients · Semestre ${settings.semester}`} error={error}>
      <Text style={{ color: C.muted }}>Le semestre 1 est prérempli avec ton fichier. Laisse vide si la matière ne compte pas dans l’UE.</Text>
      {subjects.map((x) => (
        <View key={x.code} style={{ gap: 6 }}>
          <Text style={{ fontWeight: '700', color: C.text }}>{x.code} · {x.subject}</Text>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {[0, 1, 2].map((u) => (
              <View key={u} style={{ flex: 1 }}>
                <Field label={settings.semester === 1 ? UE_NAMES[u] : `UE ${u + 1}`} value={cell(x.code, u)} keyboardType="decimal-pad"
                  onChangeText={(t) => setDraft((d) => ({ ...d, [x.code]: [0, 1, 2].map((i) => (i === u ? t : d[x.code]?.[i] ?? cell(x.code, i))) }))} />
              </View>
            ))}
          </View>
        </View>
      ))}
      <Button label="Enregistrer" onPress={submit} />
    </FormScreen>
  );
}
