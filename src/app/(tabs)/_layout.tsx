import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router/js-tabs';

import type { IconName } from '@/components/ui';
import { C } from '@/theme';

const TABS: { name: string; title: string; icon: IconName }[] = [
  { name: 'index', title: 'Accueil', icon: 'home' },
  { name: 'edt', title: 'EDT', icon: 'calendar' },
  { name: 'devoirs', title: 'Travail à faire', icon: 'book' },
  { name: 'notes', title: 'Notes', icon: 'stats-chart' },
];

export default function TabsLayout() {
  return (
    <Tabs screenOptions={{
      headerShown: false,
      tabBarActiveTintColor: C.green,
      tabBarInactiveTintColor: C.muted,
      tabBarLabelStyle: { fontSize: 10.5 },
    }}>
      {TABS.map((t) => (
        <Tabs.Screen key={t.name} name={t.name} options={{
          title: t.title,
          tabBarIcon: ({ color, size }: { color: any; size: number }) => <Ionicons name={t.icon} color={color} size={size - 1} />,
        }} />
      ))}
    </Tabs>
  );
}
