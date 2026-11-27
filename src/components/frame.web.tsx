import { Ionicons } from '@expo/vector-icons';
import { router, usePathname, type Href } from 'expo-router';
import { useCallback, useEffect, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { dayKey, shortDay, time } from '@/lib/dates';
import { desktop } from '@/lib/desktop';
import { SIDEBAR, useWide } from '@/lib/layout';
import { useStore } from '@/store';
import { makeStyles, useDark, useTheme } from '@/theme';
import { Logo } from './logo';
import type { IconName } from './ui';

type Link = { href: string; label: string; icon: IconName; on: (path: string) => boolean };

const LINKS: Link[] = [
  { href: '/', label: 'Accueil', icon: 'home', on: (p) => p === '/' },
  { href: '/edt', label: 'Emploi du temps', icon: 'calendar', on: (p) => p === '/edt' },
  { href: '/devoirs', label: 'Devoirs', icon: 'book', on: (p) => p === '/devoirs' || p === '/devoir' },
  { href: '/cours', label: 'Cours Moodle', icon: 'school', on: (p) => p === '/cours' || p.startsWith('/cours/') || p === '/moodle' },
  { href: '/notes', label: 'Notes', icon: 'stats-chart', on: (p) => p === '/notes' || p === '/note' || p === '/coefs' },
  { href: '/mail', label: 'Webmail', icon: 'mail', on: (p) => p.startsWith('/mail') },
];
const SETTINGS: Link = { href: '/reglages', label: 'Réglages', icon: 'settings', on: (p) => p === '/reglages' };
const TABS = ['/', '/edt', '/devoirs', '/cours', '/notes'];

/** Écrans posés par-dessus les onglets (mail, réglages…) : on revient d'abord aux onglets. */
function go(href: string) {
  if (router.canDismiss()) router.dismissAll();
  if (TABS.includes(href)) router.navigate(href as Href);
  else router.push(href as Href);
}

// Réglages du navigateur intégré : curseur, survol, barres de défilement et sélection.
const CSS = `
html, body { overscroll-behavior: none; }
* { scrollbar-width: thin; scrollbar-color: rgba(128, 138, 142, 0.5) transparent; }
::selection { background: rgba(46, 156, 126, 0.3); }
@media (hover: hover) {
  [role="button"]:not([aria-disabled="true"]):hover, [role="tab"]:hover, [role="checkbox"]:hover { filter: brightness(0.96); }
  html[data-theme="dark"] [role="button"]:not([aria-disabled="true"]):hover,
  html[data-theme="dark"] [role="tab"]:hover, html[data-theme="dark"] [role="checkbox"]:hover { filter: brightness(1.2); }
}
[role="button"]:focus-visible, [role="tab"]:focus-visible, [role="checkbox"]:focus-visible, [role="switch"]:focus-visible {
  outline: 2px solid #2E9C7E; outline-offset: 1px;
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
      <Pressable key={l.href} accessibilityRole="link" accessibilityState={{ selected: on }} accessibilityLabel={l.label}
        onPress={() => { if (!on || l.href !== path) go(l.href); }} style={[s.item, on && s.itemOn]}>
        <Ionicons name={(on ? l.icon : `${l.icon}-outline`) as IconName} size={20} color={on ? C.green : C.muted} />
        <Text style={[s.label, on && s.labelOn]} numberOfLines={1}>{l.label}</Text>
      </Pressable>
    );
  };
  const synced = syncedAt
    ? dayKey(syncedAt) === today ? `Actualisé à ${time(syncedAt)}` : `Actualisé le ${shortDay(dayKey(syncedAt))}`
    : 'Actualiser';
  return (
    <View style={s.side}>
      <View style={s.brand}>
        <Logo small />
        <View style={{ flex: 1 }}>
          <Text style={s.app} numberOfLines={1}>Pronote UGA</Text>
          <Text style={s.who} numberOfLines={1}>{settings.group || `${settings.name} ${settings.lastName}`}</Text>
        </View>
      </View>
      <View style={{ gap: 2 }}>{LINKS.map(item)}</View>
      <View style={{ flex: 1 }} />
      <Pressable accessibilityRole="button" accessibilityLabel="Actualiser les données" onPress={() => void refresh()} disabled={syncing} style={s.item}>
        {syncing ? <ActivityIndicator size="small" color={C.green} /> : <Ionicons name="refresh" size={20} color={C.muted} />}
        <Text style={[s.label, { color: C.muted, fontSize: 13 }]} numberOfLines={1}>{syncing ? 'Actualisation…' : synced}</Text>
      </Pressable>
      {item(SETTINGS)}
    </View>
  );
}

/**
 * Cadre de l'app pour ordinateur : barre latérale sur grand écran, thème de la fenêtre,
 * raccourcis (F5) et clic sur les notifications.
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
  // Ordinateur allumé toute la journée : nouvelles données toutes les 30 minutes.
  useEffect(() => {
    if (!desktop) return;
    const timer = setInterval(update, 30 * 60000);
    return () => clearInterval(timer);
  }, [update]);
  useEffect(() => desktop?.on('open', (path) => {
    if (ready && path) go(path);
  }), [ready]);

  // Même arbre avec ou sans barre : redimensionner la fenêtre ne perd pas la navigation.
  return (
    <View style={s.frame}>
      {ready && wide ? <Sidebar /> : null}
      <View style={{ flex: 1, minWidth: 0 }}>{children}</View>
    </View>
  );
}

const useStyles = makeStyles((C) => ({
  frame: { flex: 1, flexDirection: 'row', backgroundColor: C.bg },
  side: {
    width: SIDEBAR, backgroundColor: C.card, borderRightWidth: StyleSheet.hairlineWidth, borderRightColor: C.line,
    paddingHorizontal: 10, paddingTop: 14, paddingBottom: 10, gap: 6,
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 4, paddingBottom: 14 },
  app: { fontSize: 16, fontWeight: '700', color: C.greenDark },
  who: { fontSize: 12, color: C.muted, marginTop: 1 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 8 },
  itemOn: { backgroundColor: C.greenSoft },
  label: { flex: 1, fontSize: 15, color: C.text },
  labelOn: { color: C.greenDark, fontWeight: '700' },
}));
