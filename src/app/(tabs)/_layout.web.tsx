import { Ionicons } from '@expo/vector-icons';
import { TopTabs } from 'expo-router/js-top-tabs';

import type { IconName } from '@/components/ui';
import { useWide } from '@/lib/layout';
import { useTheme } from '@/theme';

const TABS: { name: string; title: string; icon: IconName }[] = [
  { name: 'index', title: 'Accueil', icon: 'home' },
  { name: 'edt', title: 'EDT', icon: 'calendar' },
  { name: 'devoirs', title: 'Devoirs', icon: 'book' },
  { name: 'cours', title: 'Cours', icon: 'school' },
  { name: 'notes', title: 'Notes', icon: 'stats-chart' },
];

/**
 * Ordinateur : la barre latérale (components/frame) remplace la barre du bas sur grand écran.
 * Pas de glissement à la souris ni d'animation entre les pages.
 */
export default function TabsLayout() {
  const C = useTheme();
  const wide = useWide();
  return (
    <TopTabs
      tabBarPosition="bottom"
      backBehavior="initialRoute"
      tabBar={wide ? () => null : undefined}
      screenOptions={{
        lazy: true,
        swipeEnabled: false,
        animationEnabled: false,
        sceneStyle: { backgroundColor: C.bg },
        tabBarShowIcon: true,
        tabBarActiveTintColor: C.green,
        tabBarInactiveTintColor: C.muted,
        tabBarLabelStyle: { fontSize: 11, textTransform: 'none', margin: 0 },
        tabBarItemStyle: { paddingHorizontal: 0, paddingVertical: 6 },
        tabBarIndicatorStyle: { backgroundColor: C.green, top: 0, height: 2 },
        tabBarStyle: { backgroundColor: C.card, borderTopWidth: 1, borderTopColor: C.line, elevation: 0 },
      }}>
      {TABS.map((t) => (
        <TopTabs.Screen key={t.name} name={t.name} options={{
          title: t.title,
          tabBarIcon: ({ color }: { color: any }) => <Ionicons name={t.icon} color={color} size={22} />,
        }} />
      ))}
    </TopTabs>
  );
}
