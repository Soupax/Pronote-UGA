import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text } from 'react-native';

import { useTheme } from '@/theme';
import { Header, IconBtn } from './ui';

export const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

export function FormScreen({ title, error, children }: { title: string; error?: string; children: ReactNode }) {
  const C = useTheme();
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.bg }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <Header title={title} left={<IconBtn name="arrow-back" label="Retour" onPress={goBack} />} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
        {children}
        {error ? <Text style={{ color: C.red, fontSize: 14 }}>{error}</Text> : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
