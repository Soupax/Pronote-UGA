import { randomUUID } from 'expo-crypto';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';

import { FormScreen, useGoBack } from '@/components/form-screen';
import { Button, Empty } from '@/components/ui';
import { desktop } from '@/lib/desktop';
import { launchUrl, MOODLE, readToken } from '@/lib/moodle';
import { useStore } from '@/store';
import { useTheme } from '@/theme';

/**
 * Ordinateur : la page officielle s'ouvre dans une fenêtre à part, sans script ajouté.
 * Electron n'intercepte que l'adresse de retour qui contient le jeton.
 */
export default function MoodleLogin() {
  const C = useTheme();
  const { connectMoodle } = useStore();
  const goBack = useGoBack();
  const [step, setStep] = useState<'window' | 'check' | 'closed'>('window');
  const [error, setError] = useState('');
  const started = useRef(false);
  const pending = useRef(''); // adresse de la connexion en cours

  const start = useCallback(async () => {
    if (!desktop) return;
    // Déjà ouverte : Electron la ramène au premier plan, la première demande garde la main.
    if (pending.current) return void desktop.moodleLogin(pending.current).catch(() => {});
    const passport = randomUUID();
    const launch = launchUrl(passport);
    pending.current = launch;
    setStep('window');
    setError('');
    try {
      const url = await desktop.moodleLogin(launch);
      pending.current = '';
      if (!url) return setStep('closed');
      setStep('check');
      await connectMoodle(await readToken(url, passport, desktop.md5));
      goBack();
    } catch (e) {
      pending.current = '';
      setError(e instanceof Error ? e.message : 'Connexion impossible.');
      setStep('closed');
    }
  }, [connectMoodle, goBack]);

  // La fenêtre s'ouvre tout de suite…
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void start();
  }, [start]);
  // … et se ferme si l'on quitte cet écran.
  useEffect(() => () => desktop?.cancelMoodleLogin(), []);

  if (!desktop) return <FormScreen title="Connexion Moodle"><Empty text="Disponible dans l’app pour téléphone ou ordinateur." /></FormScreen>;
  return (
    <FormScreen title="Connexion Moodle" error={error}>
      {step === 'check' ? (
        <View style={{ alignItems: 'center', gap: 12, paddingVertical: 30 }}>
          <ActivityIndicator size="large" color={C.green} />
          <Text style={{ color: C.muted }}>Vérification auprès de Moodle…</Text>
        </View>
      ) : step === 'window' ? (
        <>
          <Text style={{ color: C.text, fontSize: 15, lineHeight: 22 }}>
            Connecte-toi dans la fenêtre qui vient de s’ouvrir. Son titre indique le site affiché : la page officielle de Moodle
            ({MOODLE.replace('https://', '')}) puis celle de l’université.
          </Text>
          <Text style={{ color: C.muted, fontSize: 13 }}>
            L’app ne voit pas ton mot de passe : elle ne récupère que la clé d’accès renvoyée par Moodle à la fin.
          </Text>
          <Button kind="plain" label="Afficher la fenêtre de connexion" onPress={() => void start()} />
        </>
      ) : (
        <>
          <Text style={{ color: C.text, fontSize: 15 }}>La fenêtre de connexion est fermée.</Text>
          <Button label="Rouvrir la connexion" onPress={() => void start()} />
        </>
      )}
    </FormScreen>
  );
}
