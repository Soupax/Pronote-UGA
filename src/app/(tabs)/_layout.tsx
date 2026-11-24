import { Ionicons } from '@expo/vector-icons';
import { TopTabs } from 'expo-router/js-top-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { IconName } from '@/components/ui';
import { useTheme } from '@/theme';

const TABS: { name: string; title: string; icon: IconName }[] = [
  { name: 'index', title: 'Accueil', icon: 'home' },
  { name: 'edt', title: 'EDT', icon: 'calendar' },
  { name: 'devoirs', title: 'Devoirs', icon: 'book' },
  { name: 'cours', title: 'Cours', icon: 'school' },
  { name: 'notes', title: 'Notes', icon: 'stats-chart' },
];

/** Barre en bas, et glissement à gauche ou à droite pour changer de page (sauf dans l'EDT). */
export default function TabsLayout() {
  const C = useTheme();
  const { bottom } = useSafeAreaInsets();
  return (
    <TopTabs
      tabBarPosition="bottom"
      backBehavior="initialRoute"
      screenOptions={{
        lazy: true,
        lazyPreloadDistance: 1,
        sceneStyle: { backgroundColor: C.bg },
        tabBarShowIcon: true,
        tabBarActiveTintColor: C.green,
        tabBarInactiveTintColor: C.muted,
        tabBarLabelStyle: { fontSize: 11, textTransform: 'none', margin: 0 },
        tabBarItemStyle: { paddingHorizontal: 0, paddingVertical: 6 },
        tabBarIndicatorStyle: { backgroundColor: C.green, top: 0, height: 2 },
        tabBarStyle: { backgroundColor: C.card, paddingBottom: bottom, borderTopWidth: 1, borderTopColor: C.line, elevation: 0 },
      }}>
      {TABS.map((t) => (
        <TopTabs.Screen key={t.name} name={t.name} options={{
          title: t.title,
          swipeEnabled: t.name !== 'edt', // l'EDT glisse d'un jour à l'autre
          tabBarIcon: ({ color }: { color: any }) => <Ionicons name={t.icon} color={color} size={22} />,
        }} />
      ))}
    </TopTabs>
  );
}
