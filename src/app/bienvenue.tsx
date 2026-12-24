import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text } from 'react-native';
import { router } from 'expo-router';

import { Logo } from '@/components/logo';
import { Button, Field, Header } from '@/components/ui';
import { page } from '@/lib/layout';
import { useStore } from '@/store';
import { makeStyles, useTheme } from '@/theme';

export default function Welcome() {
  const C = useTheme();
  const s = useStyles();
  const { settings, moodleToken, prepareIntranet } = useStore();
  const [first, setFirst] = useState(settings.name);
  const [last, setLast] = useState(settings.lastName);
  const [error, setError] = useState('');

  const startIntranet = () => {
    const name = first.trim(), lastName = last.trim();
    if (!name || !lastName) return setError('Entre ton prénom et ton nom.');
    setError('');
    try {
      prepareIntranet({ thenMoodle: !moodleToken, name, lastName });
      router.push({ pathname: '/intranet', params: { setup: '1' } });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Connexion impossible.');
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.bg }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <Header title="Bienvenue" subtitle="Configuration de l’app" hideNav />
      <ScrollView contentContainerStyle={[{ padding: 16, gap: 16, paddingBottom: 48 }, page(560)]} keyboardShouldPersistTaps="handled">
        <Logo />
        <Field label="Prénom" value={first} onChangeText={setFirst} autoCapitalize="words" autoComplete="given-name" />
        <Field label="Nom" value={last} onChangeText={setLast} autoCapitalize="words" autoComplete="family-name" />
        <Text style={{ color: C.muted, lineHeight: 20 }}>
          La connexion officielle à l’intranet retrouve ton emploi du temps automatiquement, sans importer tes notes.
          L’app ne voit pas ton mot de passe et ferme la session ensuite.
        </Text>
        <Button
          label={moodleToken ? 'Continuer avec l’intranet' : 'Utiliser l’intranet puis Moodle'}
          onPress={startIntranet}
        />
        {error ? <Text style={{ color: C.red }}>{error}</Text> : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Licence"
          onPress={() => router.push('/licence')}
          style={s.licence}>
          <Text style={s.licenceText}>LICENCE</Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const useStyles = makeStyles((C) => ({
  licence: { alignSelf: 'center', paddingVertical: 8, paddingHorizontal: 12, marginTop: 4 },
  licenceText: { color: C.muted, fontSize: 12, fontWeight: '600', letterSpacing: 1 },
}));
