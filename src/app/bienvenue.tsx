import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text } from 'react-native';

import { Logo } from '@/components/logo';
import { Button, Field, Header } from '@/components/ui';
import { adeId as parseId } from '@/lib/ical';
import { page } from '@/lib/layout';
import { useStore } from '@/store';
import { useTheme } from '@/theme';

export default function Welcome() {
  const C = useTheme();
  const { adeId, settings, moodleToken, connectAde } = useStore();
  const [first, setFirst] = useState(settings.name);
  const [last, setLast] = useState(settings.lastName);
  const [input, setInput] = useState(adeId);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (thenMoodle: boolean) => {
    if (busy) return;
    const name = first.trim(), lastName = last.trim();
    if (!name || !lastName) return setError('Entre ton prénom et ton nom.');
    const id = parseId(input);
    if (!id) return setError('Entre le numéro de ton emploi du temps, ou son lien.');
    setBusy(true);
    setError('');
    try {
      await connectAde(id, { thenMoodle, name, lastName }); // l'app s'ouvre dès l'enregistrement
    } catch (e) {
      setError(`Connexion impossible : ${e instanceof Error ? e.message : 'erreur'}.`);
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.bg }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <Header title="Bienvenue" subtitle="Configuration de l’app" hideNav />
      <ScrollView contentContainerStyle={[{ padding: 16, gap: 16, paddingBottom: 48 }, page(560)]} keyboardShouldPersistTaps="handled">
        <Logo />
        <Field label="Prénom" value={first} onChangeText={setFirst} autoCapitalize="words" autoComplete="given-name" />
        <Field label="Nom" value={last} onChangeText={setLast} autoCapitalize="words" autoComplete="family-name" />
        <Field label="Identifiant de l’emploi du temps" value={input} onChangeText={setInput} placeholder="Ex. 73758" autoCapitalize="none" autoCorrect={false} />
        <Text style={{ color: C.muted }}>C’est le numéro à la fin de l’adresse intranet.iut-valence.fr/edt/…</Text>
        {error ? <Text style={{ color: C.red }}>{error}</Text> : null}
        {moodleToken ? (
          <Button label={busy ? 'Vérification…' : 'Continuer'} onPress={() => submit(false)} />
        ) : (
          <>
            <Button label={busy ? 'Vérification…' : 'Continuer vers Moodle'} onPress={() => submit(true)} />
            <Button kind="plain" label="Continuer sans Moodle" onPress={() => submit(false)} />
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
