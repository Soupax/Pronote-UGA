import { TopTabs } from 'expo-router/js-top-tabs';

import { useTheme } from '@/theme';

const TABS = ['index', 'edt', 'devoirs', 'cours', 'notes'];

/**
 * Navigation façon Pronote officiel : pas de barre d'onglets en bas, la navigation passe par
 * l'en-tête (Accueil + tiroir latéral Pronote) et les boutons « Tout voir ↗ » de la page d'accueil.
 */
export default function TabsLayout() {
  const C = useTheme();
  return (
    <TopTabs
      tabBarPosition="bottom"
      backBehavior="initialRoute"
      tabBar={() => null}
      screenOptions={{
        lazy: true,
        lazyPreloadDistance: 1,
        swipeEnabled: false,
        animationEnabled: false,
        sceneStyle: { backgroundColor: C.bg },
      }}>
      {TABS.map((name) => (
        <TopTabs.Screen key={name} name={name} />
      ))}
    </TopTabs>
  );
}
