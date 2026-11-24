import { Image } from 'expo-image';
import { View } from 'react-native';

/** Logo de l'IUT, toujours sur fond blanc : ses lettres bleu nuit seraient illisibles en sombre. */
export function Logo({ small = false }: { small?: boolean }) {
  return (
    <View style={{ alignSelf: 'center', backgroundColor: '#fff', borderRadius: small ? 8 : 12, paddingHorizontal: small ? 6 : 18, paddingVertical: small ? 3 : 12 }}>
      <Image
        source={require('@/assets/images/iut-valence.png')}
        style={small ? { width: 57, height: 42 } : { width: 170, height: 125 }}
        contentFit="contain"
        accessibilityLabel="IUT de Valence, Université Grenoble Alpes"
      />
    </View>
  );
}
