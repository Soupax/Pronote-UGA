import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect } from 'react';
import { Appearance, Platform } from 'react-native';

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
        <Stack.Protected guard={!ready}>
          <Stack.Screen name="bienvenue" />
        </Stack.Protected>
        <Stack.Protected guard={ready}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="devoir" />
          <Stack.Screen name="note" />
          <Stack.Screen name="coefs" />
          <Stack.Screen name="reglages" />
          <Stack.Screen name="moodle" />
          <Stack.Screen name="intranet" />
          <Stack.Screen name="cours/[id]" />
          <Stack.Screen name="mail/index" />
          <Stack.Screen name="mail/[id]" />
          <Stack.Screen name="mail/ecrire" />
        </Stack.Protected>
      </Stack>
    </Frame>
  );
}

export default function RootLayout() {
  return (
    <StoreProvider>
      <StatusBar style="light" />
      <Screens />
    </StoreProvider>
  );
}
