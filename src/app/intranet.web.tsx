import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';

import { FormScreen, useGoBack } from '@/components/form-screen';
import { Button, Empty } from '@/components/ui';
import { desktop } from '@/lib/desktop';
import { logoutIntranet } from '@/lib/intranet-http';
import { useStore } from '@/store';
import { useTheme } from '@/theme';

/**
 * Ordinateur : la page officielle de l'université s'ouvre dans une fenêtre à part, sans script ajouté.
 * Elle se ferme dès le retour sur l'intranet ; l'app lit alors les notes avec cette session, puis la ferme.
 */
export default function IntranetLogin() {
  const C = useTheme();
  const { importIntranet } = useStore();
  const goBack = useGoBack();
  const [step, setStep] = useState<'window' | 'check' | 'closed'>('window');
  const [error, setError] = useState('');
  const started = useRef(false);
  const pending = useRef(false);

  const start = useCallback(async () => {
    if (!desktop) return;
    // Déjà ouverte : Electron la ramène au premier plan.
    if (pending.current) return void desktop.intranet.login().catch(() => {});
    pending.current = true;
    setStep('window');
    setError('');
    try {
      const ok = await desktop.intranet.login();
      pending.current = false;
      if (!ok) return setStep('closed');
      setStep('check');
      await importIntranet();
      goBack();
    } catch (e) {
      pending.current = false;
      setError(`Notes : ${e instanceof Error ? e.message : 'connexion impossible'}.`);
      setStep('closed');
    }
  }, [importIntranet, goBack]);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void start();
  }, [start]);
  // Session fermée en quittant cet écran, notes récupérées ou non.
  useEffect(() => () => {
    desktop?.intranet.cancel();
    void logoutIntranet().catch(() => {});
  }, []);

  if (!desktop) return <FormScreen title="Notes de l’intranet"><Empty text="Disponible dans l’app pour téléphone ou ordinateur." /></FormScreen>;
  return (
    <FormScreen title="Notes de l’intranet" error={error}>
      {step === 'check' ? (
        <View style={{ alignItems: 'center', gap: 12, paddingVertical: 30 }}>
          <ActivityIndicator size="large" color={C.green} />
          <Text style={{ color: C.muted }}>Lecture des notes…</Text>
        </View>
      ) : step === 'window' ? (
        <>
          <Text style={{ color: C.text, fontSize: 15, lineHeight: 22 }}>
            Connecte-toi dans la fenêtre qui vient de s’ouvrir. Son titre indique le site affiché : la page de connexion de
            l’université (authentification.univ-grenoble-alpes.fr).
          </Text>
          <Text style={{ color: C.muted, fontSize: 13 }}>
            L’app ne voit pas ton mot de passe. Elle lit tes notes puis ferme la session : rien n’est gardé.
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
