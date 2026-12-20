import { router, type Href } from 'expo-router';
import { useMemo } from 'react';

import { addDays } from './dates';
import { useStore } from '@/store';

export const TABS = ['/', '/edt', '/devoirs', '/cours', '/notes'];

/** Ouvre un écran racine ou modal en fermant d'abord les modales éventuelles. */
export function navigateTo(href: string) {
  if (router.canDismiss()) router.dismissAll();
  if (TABS.includes(href)) router.navigate(href as Href);
  else router.push(href as Href);
}

/** Nombre de devoirs non faits à échéance des 14 prochains jours (en retard inclus). */
export function usePendingHomeworkCount(): number {
  const { homework, today } = useStore();
  return useMemo(
    () => homework.filter((h) => !h.done && h.due <= addDays(today, 14)).length,
    [homework, today],
  );
}
