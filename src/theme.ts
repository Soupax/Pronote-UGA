import { useMemo } from 'react';
import { StyleSheet, useColorScheme, type TextStyle, type ViewStyle } from 'react-native';

import { useStore } from './store';

const LIGHT = {
  green: '#007E66', // texte et icônes Pronote
  fill: '#007E66', // fonds sous du texte blanc
  greenDark: '#005F4C',
  greenSoft: '#E2F2EE',
  bg: '#ECEFF1',
  card: '#FFFFFF',
  soft: '#F5F8F7',
  tag: '#E5ECEA',
  tagText: '#3A4A46',
  text: '#1E2629',
  muted: '#606E73',
  faint: '#A2AEB2',
  line: '#DCE3E5',
  red: '#C62828',
  redFill: '#C62828',
  redSoft: '#FDECEA',
  // Tokens fidèles à la charte Pronote
  header: '#007E66',
  headerAccent: '#FFF35C',
  headerSub: '#D3EFE8',
  avatarBg: '#0A5E4D',
  pill: '#0A6E5A',
  pillText: '#FFFFFF',
  tealBorder: '#97C7BC',
  tabBg: '#F4F7F6',
  tabActiveBg: '#E1F0EC',
  tabIndicator: '#007E66',
  statusBlue: '#1264AB',
  infoBg: '#E3F0FA',
  infoText: '#0B4F7D',
  memoBg: '#F4CA4B',
  memoText: '#2A2105',
  memoTitle: '#5A460D',
  memoPlaceholder: '#7A621E',
  memoMark: 'rgba(130, 96, 10, 0.14)',
  badgeYellow: '#F4C842',
  badgeYellowText: '#1E1E1E',
  chipOnBg: '#D4ECE6',
  chipOnText: '#113029',
  watermark: 'rgba(0, 126, 102, 0.09)',
  drawerBg: '#3D4443',
  drawerActive: '#1E6B59',
  drawerRail: '#E6E8EA',
  drawerRailIcon: '#333333',
  footerBg: '#E2E7E9',
  footerText: '#435055',
  dateBoxBorder: '#B4C0C4',
};

export type Palette = typeof LIGHT;

const DARK: Palette = {
  green: '#24B094',
  fill: '#007E66',
  greenDark: '#8CE0CC',
  greenSoft: '#16352E',
  bg: '#141414',
  card: '#1F1F1F',
  soft: '#262626',
  tag: '#2C3230',
  tagText: '#C5D0CD',
  text: '#F0F2F2',
  muted: '#A0A8AB',
  faint: '#626A6D',
  line: '#2E3432',
  red: '#FF8A80',
  redFill: '#B3362F',
  redSoft: '#3A1F1E',
  // Tokens fidèles aux captures Pronote sombre
  header: '#007E66',
  headerAccent: '#FFF35C',
  headerSub: '#D3EFE8',
  avatarBg: '#0A5E4D',
  pill: '#0B6B57',
  pillText: '#FFFFFF',
  tealBorder: '#156655',
  tabBg: '#242424',
  tabActiveBg: '#1A342F',
  tabIndicator: '#C4E9E0',
  statusBlue: '#0E5A9C',
  infoBg: '#0B4F7D',
  infoText: '#FFFFFF',
  memoBg: '#F4CA4B',
  memoText: '#2A2105',
  memoTitle: '#5A460D',
  memoPlaceholder: '#7A621E',
  memoMark: 'rgba(130, 96, 10, 0.15)',
  badgeYellow: '#F4C842',
  badgeYellowText: '#1E1E1E',
  chipOnBg: '#D7EEE8',
  chipOnText: '#12312A',
  watermark: 'rgba(11, 118, 96, 0.17)',
  drawerBg: '#474747',
  drawerActive: '#1E6B59',
  drawerRail: '#E6E8EA',
  drawerRailIcon: '#3A3A3A',
  footerBg: '#4A4A4A',
  footerText: '#E2E6E8',
  dateBoxBorder: '#6A7073',
};

/** Couleurs de l'écran de démarrage animé : vert de la marque (comme le splash natif) et jaune citron des rayons. */
export const BOOT = {
  bg: '#141414',
  splash: '#009982',
  ray: '#FFF35C',
} as const;

/** Thème choisi dans les réglages ; « auto » suit celui du système. */
export function useDark(): boolean {
  const { theme } = useStore().settings;
  const system = useColorScheme();
  return (theme === 'auto' ? system : theme) === 'dark';
}

/** Palette choisie dans les réglages ; « auto » suit le thème de l'appareil. */
export function useTheme(): Palette {
  return useDark() ? DARK : LIGHT;
}

/** Feuille de styles qui suit le thème : `const useStyles = makeStyles((C) => ({ … }))`. */
export function makeStyles<const T extends Record<string, ViewStyle | TextStyle>>(build: (C: Palette) => T) {
  return function useStyles(): T {
    const C = useTheme();
    return useMemo(() => StyleSheet.create(build(C) as Record<string, ViewStyle>) as unknown as T, [C]);
  };
}

const PALETTE = [
  '#D84336', '#2E5EB5', '#7E3491', '#DF8628', '#44A84A', '#C84C84',
  '#6F9435', '#586AC7', '#B87A40', '#1E9B8A', '#D46044', '#7A7F3A',
];

/** Couleur stable par matière (« Maths » garde la sienne d'un semestre à l'autre). */
export function subjectColor(name: string): string {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return PALETTE[h % PALETTE.length];
}
