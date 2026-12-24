import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { FormScreen, useGoBack } from '@/components/form-screen';
import { Month } from '@/components/month';
import { SubjectPicker } from '@/components/subject-picker';
import { Button, Field } from '@/components/ui';
import { longDay } from '@/lib/dates';
import { num } from '@/lib/grades';
import { newId, useStore, useSubjects, type Subject } from '@/store';
import { useTheme } from '@/theme';

const str = (n: number) => String(n).replace('.', ',');

export default function GradeForm() {
  const { id, code } = useLocalSearchParams<{ id?: string; code?: string }>();
  const C = useTheme();
  const { grades, today, set } = useStore();
  const goBack = useGoBack();
  const subjects = useSubjects(true);
  const old = grades.find((g) => g.id === id);
  const [subject, setSubject] = useState<Subject | null>(old ? { code: old.code, subject: old.subject } : subjects.find((x) => x.code === code) ?? null);
  const [title, setTitle] = useState(old?.title ?? '');
  const [value, setValue] = useState(old ? str(old.value) : '');
  const [outOf, setOutOf] = useState(old ? str(old.outOf) : '20');
  const [coef, setCoef] = useState(old ? str(old.coef) : '1');
  const [date, setDate] = useState(old?.date ?? today);
  const [itemId] = useState(() => old?.id ?? newId()); // un double appui ne crée pas deux entrées
  const [error, setError] = useState('');
  const imported = old?.source === 'intranet'; // note et barème tenus à jour par l'intranet

  const submit = () => {
    const v = num(value), o = num(outOf), c = num(coef);
    if (!subject) return setError('Choisis une matière.');
    if (!(o > 0)) return setError('Le barème doit être supérieur à 0.');
    if (!(v >= 0 && v <= o)) return setError(`La note doit être comprise entre 0 et ${str(o)}.`);
    if (!(c > 0 && Number.isFinite(c))) return setError('Le coefficient doit être supérieur à 0.');
    const item = { ...old, id: itemId, ...subject, title: title.trim(), value: v, outOf: o, coef: c, date };
    set('grades', (l) => (l.some((g) => g.id === itemId) ? l.map((g) => (g.id === itemId ? item : g)) : [...l, item]));
    goBack();
  };

  return (
    <FormScreen title={old ? 'Modifier la note' : 'Nouvelle note'} error={error}>
      <SubjectPicker official value={subject} onChange={setSubject} />
      <Field label="Intitulé (facultatif)" value={title} onChangeText={setTitle} placeholder="Ex. Contrôle TD" />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1 }}><Field label="Note" value={value} onChangeText={setValue} keyboardType="decimal-pad" editable={!imported} /></View>
        <View style={{ flex: 1 }}><Field label="Sur" value={outOf} onChangeText={setOutOf} keyboardType="decimal-pad" editable={!imported} /></View>
        <View style={{ flex: 1 }}><Field label="Coef." value={coef} onChangeText={setCoef} keyboardType="decimal-pad" /></View>
      </View>
      {imported ? (
        <Text style={{ color: C.muted, fontSize: 13 }}>
          Note de l’intranet{old?.teacher ? `, publiée par ${old.teacher}` : ''} le {longDay(date)}. Sa valeur suit l’intranet à chaque récupération ;
          la matière, l’intitulé et le coefficient restent ceux choisis ici.
        </Text>
      ) : (
        <>
          <Field label="Date" value={longDay(date)} editable={false} />
          <Month value={date} onChange={setDate} />
        </>
      )}
      <Button label="Enregistrer" onPress={submit} />
      {old ? <Button kind="danger" label="Supprimer" onPress={() => {
        set('grades', (l) => l.filter((g) => g.id !== old.id));
        if (imported) set('intranetHidden', (l) => [...l, old.id]); // ne revient pas à la prochaine actualisation
        goBack();
      }} /> : null}
    </FormScreen>
  );
}
