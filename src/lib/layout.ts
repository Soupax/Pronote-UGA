import { Platform, useWindowDimensions, type ViewStyle } from 'react-native';

/** Largeur de la barre latérale de l'app pour ordinateur. */
export const SIDEBAR = 236;

/** Grand écran (ordinateur) : barre latérale, et pages sur plusieurs colonnes. Jamais sur téléphone. */
export function useWide(): boolean {
  const { width } = useWindowDimensions();
  return Platform.OS === 'web' && width >= 900;
}

/** Largeur disponible pour la page, barre latérale déduite. */
export function useContentWidth(): number {
  const { width } = useWindowDimensions();
  return Platform.OS === 'web' && width >= 900 ? width - SIDEBAR : width;
}

/** Colonne centrée sur ordinateur, pour que les lignes ne s'étirent pas sur tout l'écran. */
export const page = (maxWidth = 860): ViewStyle | null =>
  Platform.OS === 'web' ? { width: '100%', maxWidth, alignSelf: 'center' } : null;
