import { Image } from 'expo-image';
import { Text, View } from 'react-native';

import { useStore } from '@/store';
import { useTheme } from '@/theme';

/** Initiales de l'étudiant (ex. « AS ») affichées quand aucune photo de profil n'est définie. */
export function initialsOf(first: string, last: string): string {
  const a = first.trim()[0] ?? '';
  const b = last.trim()[0] ?? '';
  return (a + b).toUpperCase() || 'PU';
}

/** Avatar circulaire Pronote : affiche la photo choisie par l'utilisateur ou ses initiales. */
export function Avatar({ size = 46, borderWidth = 1.5, bg }: {
  size?: number; borderWidth?: number; bg?: string;
}) {
  const C = useTheme();
  const { avatar, settings } = useStore();
  const radius = size / 2;
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        backgroundColor: bg ?? C.avatarBg,
        borderWidth,
        borderColor: '#FFFFFF',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
      }}>
      {avatar ? (
        <Image
          source={{ uri: avatar }}
          style={{ width: size, height: size }}
          contentFit="cover"
          accessibilityLabel="Photo de profil"
        />
      ) : (
        <Text style={{ color: '#FFFFFF', fontSize: Math.round(size * 0.34), fontWeight: '700' }}>
          {initialsOf(settings.name, settings.lastName)}
        </Text>
      )}
    </View>
  );
}
