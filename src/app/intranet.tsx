import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { WebView } from 'react-native-webview';

import { useGoBack } from '@/components/form-screen';
import { Button, Header, IconBtn } from '@/components/ui';
import { INTRANET_HOST, IntranetSessionError, NOTES_URL } from '@/lib/intranet';
import { hostOf, logoutIntranet } from '@/lib/intranet-http';
import { useStore } from '@/store';
import { useTheme } from '@/theme';

/**
 * Connexion sur la page officielle de l'université. L'app n'injecte aucun script et ne voit pas
 * le mot de passe : elle attend le retour sur l'intranet, lit les notes avec cette session, puis la ferme.
 */
export default function IntranetLogin() {
  const C = useTheme();
  const { importIntranet } = useStore();
  const goBack = useGoBack();
  const [attempt, setAttempt] = useState(0);
  const [host, setHost] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const handled = useRef(false);

  const finish = async () => {
    if (handled.current) return;
    handled.current = true;
    setBusy(true);
    try {
      await importIntranet();
      goBack();
    } catch (e) {
      handled.current = false;
      setBusy(false);
      // Pas encore connecté (étape intermédiaire d'une redirection) : la page de connexion reste affichée.
      if (!(e instanceof IntranetSessionError)) setError(`Notes : ${e instanceof Error ? e.message : 'connexion impossible'}.`);
    }
  };

  // Pages https valides sans identifiants : l'authentification renforcée peut passer par d'autres serveurs de l'université.
  const allow = (url: string): boolean => url === 'about:blank' || hostOf(url) !== '';

  // Session fermée en quittant cet écran, notes récupérées ou non.
  useEffect(() => () => void logoutIntranet().catch(() => {}), []);

  const retry = () => {
    setError('');
    setAttempt((n) => n + 1);
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header title="Notes de l’intranet" subtitle={host} hideNav left={<IconBtn name="close" label="Fermer" onPress={goBack} />} />
      {error ? (
        <View style={{ padding: 16, gap: 16 }}>
          <Text style={{ color: C.red }}>{error}</Text>
          <Button label="Réessayer" onPress={retry} />
        </View>
      ) : (
        <View style={{ flex: 1 }}>
          <WebView
            key={attempt}
            source={{ uri: NOTES_URL }}
            // Pas de navigation privée : l'app lit les notes avec les cookies de cette page, effacés en quittant.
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
              <Text style={{ color: C.muted }}>Lecture des notes…</Text>
            </View>
          ) : null}
        </View>
      )}
    </View>
  );
}
