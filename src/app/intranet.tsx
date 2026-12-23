import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';
import { WebView } from 'react-native-webview';

import { useGoBack } from '@/components/form-screen';
import { Button, Field, Header, IconBtn } from '@/components/ui';
import { adeId as parseId } from '@/lib/ical';
import { HOME_URL, INTRANET_HOST, NOTES_URL, type IntranetSetup } from '@/lib/intranet';
import { hostOf, logoutIntranet } from '@/lib/intranet-http';
import { useStore } from '@/store';
import { useTheme } from '@/theme';

/**
 * Connexion sur la page officielle de l'université. L'app n'injecte aucun script et ne voit pas
 * le mot de passe : elle attend le retour sur l'intranet, lit l'accueil pour l'EDT ou les notes lors
 * d'un import manuel, puis ferme la session.
 */
export default function IntranetLogin() {
  const C = useTheme();
  const { importIntranet, connectAde, getIntranetSetup, clearIntranetSetup } = useStore();
  const goBack = useGoBack();
  const { setup: setupParam } = useLocalSearchParams<{ setup?: string }>();
  const [setup] = useState<IntranetSetup | undefined>(() => setupParam === '1' ? getIntranetSetup() : undefined);
  const [attempt, setAttempt] = useState(0);
  const [host, setHost] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [manualId, setManualId] = useState('');
  const [detected, setDetected] = useState<string[] | null>(null);
  const handled = useRef(false);

  const finish = async () => {
    if (handled.current) return;
    handled.current = true;
    setBusy(true);
    try {
      const ids = await importIntranet(setup);
      await logoutIntranet().catch(() => {});
      clearIntranetSetup();
      if (setup && ids.length !== 1) {
        setDetected(ids);
        setBusy(false);
        return;
      }
      goBack();
    } catch (e) {
      handled.current = false;
      setBusy(false);
      await logoutIntranet().catch(() => {});
      setError(`Intranet : ${e instanceof Error ? e.message : 'connexion impossible'}.`);
    }
  };

  const choose = async (id: string) => {
    if (!setup || busy) return;
    setBusy(true);
    setError('');
    try {
      await connectAde(id, setup);
      goBack();
    } catch (e) {
      setBusy(false);
      setError(`Emploi du temps : ${e instanceof Error ? e.message : 'connexion impossible'}.`);
    }
  };

  const chooseManual = async () => {
    const id = parseId(manualId);
    if (!id) return setError('Identifiant d’emploi du temps invalide.');
    await choose(id);
  };

  // Pages https valides sans identifiants : l'authentification renforcée peut passer par d'autres serveurs de l'université.
  const allow = (url: string): boolean => url === 'about:blank' || hostOf(url) !== '';

  // Setup temporaire effacé et session fermée en quittant cet écran, lecture terminée ou non.
  useEffect(() => () => {
    clearIntranetSetup();
    void logoutIntranet().catch(() => {});
  }, [clearIntranetSetup]);

  const retry = () => {
    handled.current = false;
    setDetected(null);
    setBusy(false);
    setError('');
    setAttempt((n) => n + 1);
  };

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

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header
        title={setup ? 'Connexion à l’intranet' : 'Notes de l’intranet'}
        subtitle={host}
        hideNav
        left={<IconBtn name="close" label="Fermer" onPress={goBack} />}
      />
      {detected ? (
        <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }}>
          <Text style={{ color: C.text, fontSize: 15, lineHeight: 22 }}>
            {detected.length
              ? 'Plusieurs emplois du temps personnels sont liés à ce compte. Choisis celui à utiliser.'
              : 'Aucun emploi du temps personnel n’a été détecté sur l’accueil de l’intranet.'}
          </Text>
          {error ? <Text style={{ color: C.red }}>{error}</Text> : null}
          {busy ? (
            <View style={{ alignItems: 'center', gap: 10, paddingVertical: 12 }}>
              <ActivityIndicator size="large" color={C.green} />
              <Text style={{ color: C.muted }}>Vérification de l’emploi du temps…</Text>
            </View>
          ) : detected.map((id) => (
            <Button key={id} label={`Utiliser l’emploi du temps n° ${id}`} onPress={() => void choose(id)} />
          ))}
          <Button kind="plain" label="Réessayer la détection" onPress={retry} />
          {!busy && detected.length === 0 ? manualFallback : null}
        </ScrollView>
      ) : error ? (
        <View style={{ padding: 16, gap: 16 }}>
          <Text style={{ color: C.red }}>{error}</Text>
          <Button label="Réessayer" onPress={retry} />
          {manualFallback}
        </View>
      ) : (
        <View style={{ flex: 1 }}>
          <WebView
            key={attempt}
            source={{ uri: setup ? HOME_URL : NOTES_URL }}
            // Pas de navigation privée : l'app lit la page demandée avec ces cookies, effacés en quittant.
            incognito={false}
            // originWhitelist='*' pour que onShouldStartLoadWithRequest intercepte et bloque tout schéma non-HTTPS.
            originWhitelist={['*']}
            setSupportMultipleWindows={false}
            onShouldStartLoadWithRequest={(r) => allow(r.url)}
            onNavigationStateChange={(s) => {
              const h = hostOf(s.url);
              setHost(h);
              // Retour sur l'intranet, page chargée : la session est ouverte.
              if (h === INTRANET_HOST && !s.loading) void finish();
            }}
            onError={() => {
              if (!handled.current) setError('Page inaccessible, vérifie ta connexion.');
            }}
            startInLoadingState
          />
          {busy ? (
            <View style={{ position: 'absolute', inset: 0, alignItems: 'center', gap: 12, paddingTop: 60, backgroundColor: C.bg }}>
              <ActivityIndicator size="large" color={C.green} />
              <Text style={{ color: C.muted }}>{setup ? 'Lecture de l’intranet…' : 'Lecture des notes…'}</Text>
            </View>
          ) : null}
        </View>
      )}
    </View>
  );
}
