import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { usePathname } from 'expo-router';
import { useCallback, useEffect, type ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { dayKey, pronoteDay, time } from '@/lib/dates';
import { desktop } from '@/lib/desktop';
import { SIDEBAR, useWide } from '@/lib/layout';
import { navigateTo } from '@/lib/nav';
import { useStore } from '@/store';
import { makeStyles, useDark, useTheme } from '@/theme';
import { Avatar } from './avatar';
import { PronoteDrawerProvider } from './pronote-drawer';
import { PressableScale, type IconName } from './ui';

type Link = { href: string; label: string; icon: IconName; on: (path: string) => boolean };

const LINKS: Link[] = [
  { href: '/', label: 'Page d’accueil', icon: 'home', on: (p) => p === '/' },
  { href: '/edt', label: 'Emploi du temps', icon: 'calendar', on: (p) => p === '/edt' },
  { href: '/devoirs', label: 'Travail à faire', icon: 'book', on: (p) => p === '/devoirs' || p === '/devoir' },
  { href: '/cours', label: 'Contenus & ressources', icon: 'folder', on: (p) => p === '/cours' || p.startsWith('/cours/') || p === '/moodle' },
  { href: '/notes', label: 'Mes notes', icon: 'stats-chart', on: (p) => p === '/notes' || p === '/note' || p === '/coefs' || p === '/intranet' },
  { href: '/mail', label: 'Webmail', icon: 'mail', on: (p) => p.startsWith('/mail') },
];
const SETTINGS: Link = { href: '/reglages', label: 'Réglages', icon: 'settings', on: (p) => p === '/reglages' };

// Réglages du navigateur intégré : curseur, survol, barres de défilement et sélection.
const CSS = `
html, body { overscroll-behavior: none; }
* { scrollbar-width: thin; scrollbar-color: rgba(128, 138, 142, 0.5) transparent; }
::selection { background: rgba(0, 126, 102, 0.35); }
@media (hover: hover) {
  [role="button"]:not([aria-disabled="true"]):hover, [role="tab"]:hover, [role="checkbox"]:hover { filter: brightness(0.95); }
  html[data-theme="dark"] [role="button"]:not([aria-disabled="true"]):hover,
  html[data-theme="dark"] [role="tab"]:hover, html[data-theme="dark"] [role="checkbox"]:hover { filter: brightness(1.16); }
}
[role="button"]:focus-visible, [role="tab"]:focus-visible, [role="checkbox"]:focus-visible, [role="switch"]:focus-visible {
  outline: 2px solid #007E66; outline-offset: 1px;
}
`;

if (typeof document !== 'undefined' && !document.getElementById('pronote-desktop')) {
  const style = document.createElement('style');
  style.id = 'pronote-desktop';
  style.textContent = CSS;
  document.head.appendChild(style);
}

function Sidebar() {
  const s = useStyles();
  const C = useTheme();
  const path = usePathname();
  const { settings, syncing, syncedAt, refresh, today } = useStore();
  const item = (l: Link) => {
    const on = l.on(path);
    return (
      <PressableScale key={l.href} accessibilityRole="link" accessibilityState={{ selected: on }} accessibilityLabel={l.label}
        onPress={() => { if (!on || l.href !== path) navigateTo(l.href); }} style={[s.item, on && s.itemOn]}>
        <Ionicons name={(on ? l.icon : `${l.icon}-outline`) as IconName} size={19} color={on ? C.green : C.muted} />
        <Text style={[s.label, on && s.labelOn]} numberOfLines={1}>{l.label}</Text>
      </PressableScale>
    );
  };
  const synced = syncedAt
    ? dayKey(syncedAt) === today ? `Synchro ${time(syncedAt)}` : `Synchro ${pronoteDay(dayKey(syncedAt))}`
    : 'Actualiser';
  const studentName = `${settings.lastName.toUpperCase()} ${settings.name}`.trim() || 'Pronote UGA';
  return (
    <View style={s.side}>
      <View style={s.brand}>
        <Avatar size={38} borderWidth={2} />
        <View style={{ flex: 1 }}>
          <Text style={s.app} numberOfLines={1}>{studentName}</Text>
          <Text style={s.who} numberOfLines={1}>{settings.group || 'IUT de Valence'}</Text>
        </View>
      </View>
      <View style={{ gap: 2, paddingHorizontal: 8 }}>{LINKS.map(item)}</View>
      <View style={{ flex: 1 }} />
      <View style={{ gap: 2, paddingHorizontal: 8 }}>
        <PressableScale accessibilityRole="button" accessibilityLabel="Actualiser les données" onPress={() => void refresh()} disabled={syncing} style={s.item}>
          {syncing ? <ActivityIndicator size="small" color={C.green} /> : <Ionicons name="refresh" size={19} color={C.muted} />}
          <Text style={[s.label, { color: C.muted, fontSize: 13 }]} numberOfLines={1}>{syncing ? 'Actualisation…' : synced}</Text>
        </PressableScale>
        {item(SETTINGS)}
        <PressableScale accessibilityRole="link" accessibilityState={{ selected: path === '/licence' }} accessibilityLabel="Licence"
          onPress={() => { if (path !== '/licence') navigateTo('/licence'); }} style={[s.item, path === '/licence' && s.itemOn]}>
          <MaterialCommunityIcons name="scale-balance" size={19} color={path === '/licence' ? C.green : C.muted} />
          <Text style={[s.label, path === '/licence' && s.labelOn]} numberOfLines={1}>Licence</Text>
        </PressableScale>
      </View>
    </View>
  );
}

/**
 * Cadre de l'app pour ordinateur : barre latérale sur grand écran, tiroir Pronote sur fenêtre étroite,
 * thème de la fenêtre, raccourcis (F5) et clic sur les notifications.
 */
export function Frame({ ready, children }: { ready: boolean; children: ReactNode }) {
  const s = useStyles();
  const wide = useWide();
  const dark = useDark();
  const { settings, refresh } = useStore();

  useEffect(() => {
    desktop?.setTheme(settings.theme);
  }, [settings.theme]);
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
  }, [dark]);

  const update = useCallback(() => void refresh(), [refresh]);
  useEffect(() => desktop?.on('refresh', update), [update]);
  useEffect(() => {
    if (!desktop) return;
    const timer = setInterval(update, 30 * 60000);
    return () => clearInterval(timer);
  }, [update]);
  useEffect(() => desktop?.on('open', (path) => {
    if (ready && path) navigateTo(path);
  }), [ready]);

  return (
    <PronoteDrawerProvider>
      <View style={s.frame}>
        {ready && wide ? <Sidebar /> : null}
        <View style={{ flex: 1, minWidth: 0 }}>{children}</View>
      </View>
    </PronoteDrawerProvider>
  );
}

const useStyles = makeStyles((C) => ({
  frame: { flex: 1, flexDirection: 'row', backgroundColor: C.bg },
  side: {
    width: SIDEBAR,
    backgroundColor: C.card,
    borderRightWidth: StyleSheet.hairlineWidth,
    borderRightColor: C.line,
    paddingBottom: 10,
    gap: 10,
  },
  brand: {
    backgroundColor: C.header,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 16,
    borderBottomRightRadius: 16,
  },
  app: { fontSize: 14, fontWeight: '700', color: '#FFFFFF' },
  who: { fontSize: 12, color: C.headerSub, marginTop: 1 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 11, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 6 },
  itemOn: { backgroundColor: C.tabActiveBg, borderLeftWidth: 3, borderLeftColor: C.header },
  label: { flex: 1, fontSize: 14.5, color: C.text },
  labelOn: { color: C.greenDark, fontWeight: '700' },
}));
