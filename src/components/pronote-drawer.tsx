import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { usePathname } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  Animated, Easing, Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { alert } from '@/lib/alert';
import { dayKey, pronoteDay, time } from '@/lib/dates';
import { navigateTo, usePendingHomeworkCount } from '@/lib/nav';
import { Avatar } from './avatar';
import { useStore } from '@/store';
import { makeStyles, useTheme } from '@/theme';

type DrawerCtx = {
  openDrawer: () => void;
  closeDrawer: () => void;
};

const Ctx = createContext<DrawerCtx>({ openDrawer: () => {}, closeDrawer: () => {} });

export const usePronoteDrawer = () => useContext(Ctx);

const browse = (url: string) =>
  void WebBrowser.openBrowserAsync(url).catch(() => alert('Page inaccessible', 'Aucun navigateur n’a pu l’ouvrir.'));

type MenuEntry = { label: string; href?: string; action?: () => void; badge?: number };
type MenuGroup = {
  key: string;
  label: string;
  href?: string;
  items?: MenuEntry[];
};

const SUB_ROW_HEIGHT = 44;

/** Catégorie accordéon animée (hauteur + opacité + rotation de la flèche, sans surlignage vert multiple). */
function AccordionSection({ group, isOpen, onToggle, onSelect }: {
  group: MenuGroup;
  isOpen: boolean;
  onToggle: () => void;
  onSelect: (href?: string, action?: () => void) => void;
}) {
  const s = useStyles();
  const anim = useRef(new Animated.Value(isOpen ? 1 : 0)).current;
  const itemCount = group.items?.length ?? 0;

  useEffect(() => {
    Animated.timing(anim, {
      toValue: isOpen ? 1 : 0,
      duration: 210,
      easing: isOpen ? Easing.out(Easing.cubic) : Easing.in(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [isOpen, anim]);

  if (!group.items) {
    return (
      <Pressable
        accessibilityRole="button"
        onPress={() => onSelect(group.href)}
        style={({ pressed }) => [s.groupRow, pressed && s.rowPressed]}>
        <Text style={s.groupText}>{group.label}</Text>
      </Pressable>
    );
  }

  const maxHeight = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, itemCount * SUB_ROW_HEIGHT + 6],
  });
  const rotate = anim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '180deg'],
  });

  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: isOpen }}
        onPress={onToggle}
        style={({ pressed }) => [s.groupRow, pressed && s.rowPressed]}>
        <Text style={s.groupText}>{group.label}</Text>
        <Animated.View style={{ transform: [{ rotate }] }}>
          <Ionicons name="caret-down" size={12} color="#E5E9E8" />
        </Animated.View>
      </Pressable>

      <Animated.View style={[s.subWrap, { maxHeight, opacity: anim }]}>
        {group.items.map((it) => (
          <Pressable
            key={it.label}
            accessibilityRole="button"
            onPress={() => onSelect(it.href, it.action)}
            style={({ pressed }) => [s.subRow, pressed && s.rowPressed]}>
            <Text style={s.subText}>{it.label}</Text>
            {it.badge ? (
              <View style={s.subBadge}>
                <Text style={s.subBadgeText}>{it.badge}</Text>
              </View>
            ) : null}
          </Pressable>
        ))}
      </Animated.View>
    </View>
  );
}

export function PronoteDrawerProvider({ children }: { children: ReactNode }) {
  const [visible, setVisible] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  const { width: winWidth } = useWindowDimensions();
  const panelWidth = Math.min(315, Math.round(winWidth * 0.68));
  const railWidth = 58;
  const totalWidth = panelWidth + railWidth;

  const progress = useRef(new Animated.Value(0)).current;
  const closing = useRef(false);

  const openDrawer = useCallback(() => {
    closing.current = false;
    setVisible(true);
  }, []);

  const closeWith = useCallback((after?: () => void) => {
    if (closing.current) return;
    closing.current = true;
    Animated.timing(progress, {
      toValue: 0,
      duration: 210,
      easing: Easing.in(Easing.cubic),
      useNativeDriver: true,
    }).start(() => {
      closing.current = false;
      setVisible(false);
      after?.();
    });
  }, [progress]);

  const closeDrawer = useCallback(() => closeWith(), [closeWith]);

  useEffect(() => {
    if (!visible) return;
    progress.setValue(0);
    Animated.timing(progress, {
      toValue: 1,
      duration: 250,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [visible, progress]);

  const value = useMemo(() => ({ openDrawer, closeDrawer }), [openDrawer, closeDrawer]);

  const s = useStyles();
  const C = useTheme();
  const insets = useSafeAreaInsets();
  const path = usePathname();
  const { settings, syncedAt, syncing, refresh } = useStore();
  const pendingCount = usePendingHomeworkCount();

  const groups: MenuGroup[] = useMemo(() => [
    { key: 'home', label: 'Page d’accueil', href: '/' },
    { key: 'edt', label: 'Emploi du temps', href: '/edt' },
    {
      key: 'cahier',
      label: 'Cahier de textes',
      items: [
        { label: 'Contenus et ressources', href: '/cours' },
        { label: 'Travail à faire', href: '/devoirs', badge: pendingCount || undefined },
      ],
    },
    {
      key: 'notes',
      label: 'Notes',
      items: [
        { label: 'Mes notes', href: '/notes' },
        { label: 'Coefficients des UE', href: '/coefs' },
        { label: 'Importer de l’intranet', href: '/intranet' },
      ],
    },
    {
      key: 'services',
      label: 'Services',
      items: [
        { label: 'Webmail', href: '/mail' },
        { label: 'Intranet IUT', action: () => browse('https://intranet.iut-valence.fr/') },
        { label: 'Impression UGA', action: () => browse('https://impression.univ-grenoble-alpes.fr/user') },
      ],
    },
    { key: 'settings', label: 'Réglages', href: '/reglages' },
  ], [pendingCount]);

  const toggleGroup = (key: string) => {
    setExpanded((cur) => (cur === key ? null : key));
  };

  const go = (href?: string, action?: () => void) => {
    closeWith(() => {
      if (action) {
        action();
        return;
      }
      if (href && href !== path) navigateTo(href);
    });
  };

  const fullName = `${settings.lastName.toUpperCase()} ${settings.name}`.trim() || 'Pronote UGA';
  const syncLabel = syncedAt ? `${pronoteDay(dayKey(syncedAt))} à ${time(syncedAt)}` : 'jamais synchronisé';

  const translateX = progress.interpolate({ inputRange: [0, 1], outputRange: [totalWidth, 0] });
  const scrimOpacity = progress.interpolate({ inputRange: [0, 1], outputRange: [0, 1] });

  return (
    <Ctx.Provider value={value}>
      {children}
      <Modal visible={visible} transparent animationType="none" onRequestClose={closeDrawer} statusBarTranslucent>
        <View style={{ flex: 1 }}>
          <View style={{ height: insets.top, backgroundColor: '#000000' }} />
          <View style={s.stage}>
            <Animated.View style={[s.scrim, { opacity: scrimOpacity }]}>
              <Pressable style={StyleSheet.absoluteFill} onPress={closeDrawer} accessibilityLabel="Fermer le menu" />
            </Animated.View>

            <Animated.View style={[s.drawerWrap, { width: totalWidth, transform: [{ translateX }] }]}>
              {/* Panneau accordéon gris foncé */}
              <View style={[s.panel, { width: panelWidth, paddingBottom: insets.bottom + 12 }]}>
                <View style={s.profile}>
                  <Pressable accessibilityRole="button" accessibilityLabel="Modifier le profil et la photo" onPress={() => go('/reglages')} style={s.profileRow}>
                    <Avatar size={44} borderWidth={1.5} bg={C.header} />
                    <View style={{ flex: 1 }}>
                      <Text style={s.profileName} numberOfLines={2}>
                        {fullName}{settings.group ? ` (${settings.group})` : ''}
                      </Text>
                    </View>
                  </Pressable>
                  <Text style={s.school}>IUT DE VALENCE · UNIVERSITÉ GRENOBLE ALPES</Text>
                  <Text style={s.prevLabel}>Dernière synchronisation :</Text>
                  <Text style={s.prevDate}>{syncLabel}</Text>
                </View>

                <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingVertical: 8 }}>
                  {groups.map((g) => (
                    <AccordionSection
                      key={g.key}
                      group={g}
                      isOpen={expanded === g.key}
                      onToggle={() => toggleGroup(g.key)}
                      onSelect={go}
                    />
                  ))}
                </ScrollView>
              </View>

              {/* Rail vertical clair à droite : menu, webmail, paramètres (roue crantée), licence (balance), actualiser */}
              <View style={[s.rail, { width: railWidth, paddingBottom: insets.bottom + 18 }]}>
                <Pressable accessibilityRole="button" accessibilityLabel="Fermer le menu" onPress={closeDrawer} style={s.railBtn}>
                  <View style={s.bars}>
                    <View style={[s.bar, { width: 22, backgroundColor: C.drawerRailIcon }]} />
                    <View style={[s.bar, { width: 16, backgroundColor: C.drawerRailIcon }]} />
                    <View style={[s.bar, { width: 10, backgroundColor: C.drawerRailIcon }]} />
                  </View>
                </Pressable>

                <Pressable accessibilityRole="button" accessibilityLabel="Webmail" onPress={() => go('/mail')} style={s.railBtn}>
                  <Ionicons name="mail" size={24} color={C.drawerRailIcon} />
                </Pressable>

                <View style={s.railSep} />

                <Pressable accessibilityRole="button" accessibilityLabel="Réglages" onPress={() => go('/reglages')} style={s.railBtn}>
                  <Ionicons name="settings-outline" size={24} color={C.drawerRailIcon} />
                </Pressable>

                <Pressable accessibilityRole="button" accessibilityLabel="Licence" onPress={() => go('/licence')} style={s.railBtn}>
                  <MaterialCommunityIcons name="scale-balance" size={24} color={C.drawerRailIcon} />
                </Pressable>

                <View style={{ flex: 1 }} />

                <View style={s.railSep} />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Actualiser"
                  onPress={() => closeWith(() => void refresh())}
                  style={s.railBtn}>
                  <Ionicons name={syncing ? 'sync' : 'refresh-outline'} size={24} color={C.drawerRailIcon} />
                </Pressable>
              </View>
            </Animated.View>
          </View>
        </View>
      </Modal>
    </Ctx.Provider>
  );
}

const useStyles = makeStyles((C) => ({
  stage: { flex: 1, flexDirection: 'row', justifyContent: 'flex-end', overflow: 'hidden' },
  scrim: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(0,0,0,0.48)' },
  drawerWrap: { flexDirection: 'row', height: '100%' },
  panel: {
    backgroundColor: C.drawerBg,
    paddingTop: 14,
  },
  profile: {
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.65)',
    gap: 5,
  },
  profileRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 4 },
  profileName: { color: '#FFFFFF', fontSize: 15, fontWeight: '600' },
  school: { color: '#E0E4E3', fontSize: 12.5, letterSpacing: 0.2 },
  prevLabel: { color: '#CFD4D3', fontSize: 12, marginTop: 4 },
  prevDate: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '600' },
  groupRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 13,
  },
  rowPressed: { backgroundColor: 'rgba(255,255,255,0.08)' },
  groupText: { color: '#F2F4F3', fontSize: 15.5, fontWeight: '600' },
  subWrap: {
    overflow: 'hidden',
    backgroundColor: 'rgba(0,0,0,0.12)',
  },
  subRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: SUB_ROW_HEIGHT,
    paddingLeft: 32,
    paddingRight: 18,
  },
  subText: { color: '#E3E6E7', fontSize: 15 },
  subBadge: {
    minWidth: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#121212',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  subBadgeText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  rail: {
    backgroundColor: C.drawerRail,
    alignItems: 'center',
    paddingTop: 14,
    gap: 14,
  },
  railBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  bars: { alignItems: 'flex-end', gap: 4.5 },
  bar: { height: 2.8, borderRadius: 2 },
  railSep: { width: 26, height: StyleSheet.hairlineWidth, backgroundColor: '#B8BDC0' },
}));
