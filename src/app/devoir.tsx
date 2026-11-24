import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { FormScreen, useGoBack } from '@/components/form-screen';
import { Month } from '@/components/month';
import { SubjectPicker } from '@/components/subject-picker';
import { Button, Field } from '@/components/ui';
import { addDays, longDay } from '@/lib/dates';
import { newId, useStore, type Subject } from '@/store';

export default function HomeworkForm() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { homework, today, set } = useStore();
  const goBack = useGoBack();
  const old = homework.find((h) => h.id === id);
  const [subject, setSubject] = useState<Subject | null>(old ? { code: old.code, subject: old.subject } : null);
  const [text, setText] = useState(old?.text ?? '');
  const [due, setDue] = useState(old?.due ?? addDays(today, 1));
  const [itemId] = useState(() => old?.id ?? newId()); // un double appui ne crée pas deux entrées
  const [error, setError] = useState('');

  const submit = () => {
    if (!subject) return setError('Choisis une matière.');
    if (!text.trim()) return setError('Décris le travail à faire.');
    const item = { id: itemId, ...subject, text: text.trim(), due, done: old?.done ?? false, source: 'perso' as const };
    set('homework', (l) => (l.some((h) => h.id === itemId) ? l.map((h) => (h.id === itemId ? item : h)) : [...l, item]));
    goBack();
  };

  return (
    <FormScreen title={old ? 'Modifier le devoir' : 'Nouveau devoir'} error={error}>
      <SubjectPicker value={subject} onChange={setSubject} />
      <Field label="Travail à faire" value={text} onChangeText={setText} multiline placeholder="Ex. Exercices 3 et 4, finir le TP…" style={{ minHeight: 90, textAlignVertical: 'top' }} />
      <Field label="Pour le" value={longDay(due)} editable={false} />
      <Month value={due} onChange={setDue} />
      <Button label="Enregistrer" onPress={submit} />
      {old ? <Button kind="danger" label="Supprimer" onPress={() => { set('homework', (l) => l.filter((h) => h.id !== old.id)); goBack(); }} /> : null}
    </FormScreen>
  );
}
