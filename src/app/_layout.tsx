import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect, useState } from 'react';
import { Appearance, Platform, View } from 'react-native';

import { BootAnimation } from '@/components/boot-animation';
import { Frame } from '@/components/frame';
import { StoreProvider, useStore } from '@/store';
import { useTheme } from '@/theme';

function Screens() {
  const { adeId, settings } = useStore();
  const C = useTheme();
  const ready = adeId !== '' && settings.name !== '' && settings.lastName !== '';
  useEffect(() => {
    if (Platform.OS === 'web') return;
    Appearance.setColorScheme(settings.theme); // boîtes de dialogue et clavier ; « auto » rend la main au système
    void SystemUI.setBackgroundColorAsync(C.bg).catch(() => {});
  }, [settings.theme, C.bg]);
  return (
    <Frame ready={ready}>
      <Stack screenOptions={{ headerShown: false, animation: 'fade', contentStyle: { backgroundColor: C.bg } }}>
        <Stack.Protected guard={!ready} redirectTo="/">
          <Stack.Screen name="bienvenue" />
        </Stack.Protected>
        <Stack.Protected guard={ready} redirectTo="/bienvenue">
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="devoir" />
          <Stack.Screen name="note" />
          <Stack.Screen name="coefs" />
          <Stack.Screen name="reglages" />
          <Stack.Screen name="licence" />
          <Stack.Screen name="moodle" />
          <Stack.Screen name="cours/[id]" />
          <Stack.Screen name="mail/index" />
          <Stack.Screen name="mail/[id]" />
          <Stack.Screen name="mail/ecrire" />
        </Stack.Protected>
        {/* Unique et accessible avant/après configuration, sans dupliquer le nom dans les gardes. */}
        <Stack.Screen name="intranet" />
      </Stack>
    </Frame>
  );
}

export default function RootLayout() {
  const [booted, setBooted] = useState(false);
  return (
    <StoreProvider>
      <StatusBar style="light" />
      <View style={{ flex: 1 }}>
        <Screens />
        {booted ? null : <BootAnimation onDone={() => setBooted(true)} />}
      </View>
    </StoreProvider>
  );
}
