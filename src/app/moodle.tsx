import { CryptoDigestAlgorithm, digestStringAsync, randomUUID } from 'expo-crypto';
import { useRef, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { WebView } from 'react-native-webview';

import { useGoBack } from '@/components/form-screen';
import { Button, Header, IconBtn } from '@/components/ui';
import { hostOf } from '@/lib/intranet';
import { isTokenUrl, launchUrl, readToken } from '@/lib/moodle';
import { useStore } from '@/store';
import { useTheme } from '@/theme';

const md5 = (s: string) => digestStringAsync(CryptoDigestAlgorithm.MD5, s);

/**
 * Connexion sur la page officielle. L'app n'injecte aucun script dans la page :
 * elle n'intercepte que l'adresse de retour qui contient le jeton.
 */
export default function MoodleLogin() {
  const C = useTheme();
  const { connectMoodle } = useStore();
  const goBack = useGoBack();
  const [passport, setPassport] = useState(() => randomUUID());
  const [host, setHost] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const handled = useRef(false);

  const finish = async (url: string) => {
    if (handled.current) return;
    handled.current = true;
    setBusy(true);
    try {
      await connectMoodle(await readToken(url, passport, md5));
      goBack();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Connexion impossible.');
      setBusy(false);
    }
  };

  // Seules les pages https valides s'ouvrent ; l'adresse de retour est interceptée.
  const allow = (url: string): boolean => {
    if (isTokenUrl(url)) {
      void finish(url);
      return false;
    }
    return url === 'about:blank' || hostOf(url) !== '';
  };

  const retry = () => {
    handled.current = false;
    setError('');
    setPassport(randomUUID());
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header title="Connexion Moodle" subtitle={host} hideNav left={<IconBtn name="close" label="Fermer" onPress={goBack} />} />
      {error ? (
        <View style={{ padding: 16, gap: 16 }}>
          <Text style={{ color: C.red }}>{error}</Text>
          <Button label="Réessayer" onPress={retry} />
        </View>
      ) : busy ? (
        <>
          {/* Vide les cookies de la connexion CAS : seul le jeton est conservé. */}
          <WebView incognito source={{ html: '' }} style={{ height: 1, flex: 0, opacity: 0 }} />
          <ActivityIndicator style={{ marginTop: 60 }} size="large" color={C.green} />
        </>
      ) : (
        <WebView
          key={passport}
          source={{ uri: launchUrl(passport) }}
          incognito
          originWhitelist={['*']}
          setSupportMultipleWindows={false}
          onShouldStartLoadWithRequest={(r) => allow(r.url)}
          onNavigationStateChange={(s) => {
            if (isTokenUrl(s.url)) void finish(s.url);
            else setHost(hostOf(s.url));
          }}
          onError={({ nativeEvent: n }) => {
            if (isTokenUrl(n.url)) void finish(n.url);
            else if (!handled.current) setError('Page inaccessible, vérifie ta connexion.');
          }}
          startInLoadingState
        />
      )}
    </View>
  );
}
