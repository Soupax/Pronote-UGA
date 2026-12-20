import { router, useNavigation } from 'expo-router';
import { useCallback, type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text } from 'react-native';

import { page } from '@/lib/layout';
import { useTheme } from '@/theme';
import { Header, IconBtn } from './ui';

export const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

/** Retour après une attente : sans effet si l'utilisateur a déjà quitté l'écran. */
export function useGoBack() {
  const nav = useNavigation();
  return useCallback(() => {
    if (nav.isFocused()) goBack();
  }, [nav]);
}

export function FormScreen({ title, error, children }: { title: string; error?: string; children: ReactNode }) {
  const C = useTheme();
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.bg }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <Header title={title} hideNav left={<IconBtn name="arrow-back" label="Retour" onPress={goBack} />} />
      <ScrollView contentContainerStyle={[{ padding: 16, gap: 16, paddingBottom: 48 }, page(760)]} keyboardShouldPersistTaps="handled">
        {children}
        {error ? <Text style={{ color: C.red, fontSize: 14 }}>{error}</Text> : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
