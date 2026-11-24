import { Image } from 'expo-image';
import { View } from 'react-native';

/** Logo de l'IUT, toujours sur fond blanc : ses lettres bleu nuit seraient illisibles en sombre. */
export function Logo({ stacked = false }: { stacked?: boolean }) {
  return (
    <View style={{ alignSelf: 'center', backgroundColor: '#fff', borderRadius: 12, paddingHorizontal: 18, paddingVertical: 12 }}>
      <Image
        source={stacked ? require('@/assets/images/iut-valence.png') : require('@/assets/images/iut-valence-long.png')}
        style={stacked ? { width: 170, height: 125 } : { width: 190, height: 46 }}
        contentFit="contain"
        accessibilityLabel="IUT de Valence, Université Grenoble Alpes"
      />
    </View>
  );
}
