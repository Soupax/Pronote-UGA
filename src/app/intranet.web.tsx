import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';

import { FormScreen, useGoBack } from '@/components/form-screen';
import { Button, Empty, Field } from '@/components/ui';
import { desktop } from '@/lib/desktop';
import { adeId as parseId } from '@/lib/ical';
import type { IntranetSetup } from '@/lib/intranet';
import { logoutIntranet } from '@/lib/intranet-http';
import { useStore } from '@/store';
import { useTheme } from '@/theme';

/**
 * Ordinateur : la page officielle de l'université s'ouvre dans une fenêtre à part, sans script ajouté.
 * Elle se ferme dès le retour sur l'intranet ; l'app lit alors l'accueil pour l'EDT ou les notes lors
 * d'un import manuel, puis ferme la session.
 */
export default function IntranetLogin() {
  const C = useTheme();
  const { importIntranet, connectAde, getIntranetSetup, clearIntranetSetup } = useStore();
  const goBack = useGoBack();
  const { setup: setupParam } = useLocalSearchParams<{ setup?: string }>();
  const [setup] = useState<IntranetSetup | undefined>(() => setupParam === '1' ? getIntranetSetup() : undefined);
  const [step, setStep] = useState<'window' | 'check' | 'closed'>('window');
  const [error, setError] = useState('');
  const [manualId, setManualId] = useState('');
  const [detected, setDetected] = useState<string[] | null>(null);
  const [choosing, setChoosing] = useState(false);
  const started = useRef(false);
  const pending = useRef(false);

  const start = useCallback(async () => {
    if (!desktop) return;
    // Déjà ouverte : Electron la ramène au premier plan.
    if (pending.current) return void desktop.intranet.login(setup ? 'home' : 'notes').catch(() => {});
    pending.current = true;
    setStep('window');
    setError('');
    setDetected(null);
    try {
      const ok = await desktop.intranet.login(setup ? 'home' : 'notes');
      pending.current = false;
      if (!ok) return setStep('closed');
      setStep('check');
      const ids = await importIntranet(setup);
      await logoutIntranet().catch(() => {});
      clearIntranetSetup();
      if (setup && ids.length !== 1) {
        setDetected(ids);
        setStep('closed');
        return;
      }
      goBack();
    } catch (e) {
      pending.current = false;
      await logoutIntranet().catch(() => {});
      setError(`Intranet : ${e instanceof Error ? e.message : 'connexion impossible'}.`);
      setStep('closed');
    }
  }, [importIntranet, goBack, setup, clearIntranetSetup]);

  const choose = async (id: string) => {
    if (!setup || choosing) return;
    setChoosing(true);
    setError('');
    try {
      await connectAde(id, setup);
      goBack();
    } catch (e) {
      setError(`Emploi du temps : ${e instanceof Error ? e.message : 'connexion impossible'}.`);
    } finally {
      setChoosing(false);
    }
  };

  const chooseManual = async () => {
    const id = parseId(manualId);
    if (!id) return setError('Identifiant d’emploi du temps invalide.');
    await choose(id);
  };

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void start();
  }, [start]);
  // Setup temporaire effacé et session fermée en quittant cet écran, lecture terminée ou non.
  useEffect(() => () => {
    clearIntranetSetup();
    desktop?.intranet.cancel();
    void logoutIntranet().catch(() => {});
  }, [clearIntranetSetup]);

  // Secours uniquement en cas d'échec : l'écran principal et la détection nominale restent automatiques.
  const manualFallback = setup ? (
    <View style={{ gap: 14 }}>
      <Field
        label="Identifiant EDT manuel"
        value={manualId}
        onChangeText={setManualId}
        placeholder="Ex. 73758"
        autoCapitalize="none"
        autoCorrect={false}
      />
      <Button kind="plain" label="Utiliser cet identifiant" onPress={() => void chooseManual()} />
    </View>
  ) : null;

  if (!desktop) return <FormScreen title="Notes de l’intranet"><Empty text="Disponible dans l’app pour téléphone ou ordinateur." /></FormScreen>;
  return (
    <FormScreen title={setup ? 'Connexion à l’intranet' : 'Notes de l’intranet'} error={error}>
      {detected ? (
        <>
          <Text style={{ color: C.text, fontSize: 15, lineHeight: 22 }}>
            {detected.length
              ? 'Plusieurs emplois du temps personnels sont liés à ce compte. Choisis celui à utiliser.'
              : 'Aucun emploi du temps personnel n’a été détecté sur l’accueil de l’intranet.'}
          </Text>
          {choosing ? (
            <View style={{ alignItems: 'center', gap: 12, paddingVertical: 20 }}>
              <ActivityIndicator size="large" color={C.green} />
              <Text style={{ color: C.muted }}>Vérification de l’emploi du temps…</Text>
            </View>
          ) : detected.map((id) => (
            <Button key={id} label={`Utiliser l’emploi du temps n° ${id}`} onPress={() => void choose(id)} />
          ))}
          <Button kind="plain" label="Réessayer la détection" onPress={() => void start()} />
          {!choosing && detected.length === 0 ? manualFallback : null}
        </>
      ) : step === 'check' ? (
        <View style={{ alignItems: 'center', gap: 12, paddingVertical: 30 }}>
          <ActivityIndicator size="large" color={C.green} />
          <Text style={{ color: C.muted }}>{setup ? 'Lecture de l’intranet…' : 'Lecture des notes…'}</Text>
        </View>
      ) : step === 'window' ? (
        <>
          <Text style={{ color: C.text, fontSize: 15, lineHeight: 22 }}>
            Connecte-toi dans la fenêtre qui vient de s’ouvrir. Son titre indique le site affiché : la page de connexion de
            l’université (authentification.univ-grenoble-alpes.fr).
          </Text>
          <Text style={{ color: C.muted, fontSize: 13 }}>
            L’app ne voit pas ton mot de passe. Elle lit {setup
              ? 'l’accueil pour retrouver ton emploi du temps, sans importer tes notes'
              : 'tes notes pour cet import manuel'}, puis ferme la session : rien n’est gardé.
          </Text>
          <Button kind="plain" label="Afficher la fenêtre de connexion" onPress={() => void start()} />
        </>
      ) : (
        <>
          <Text style={{ color: C.text, fontSize: 15 }}>La fenêtre de connexion est fermée.</Text>
          <Button label="Rouvrir la connexion" onPress={() => void start()} />
          {manualFallback}
        </>
      )}
    </FormScreen>
  );
}
