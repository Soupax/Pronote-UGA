import { Platform } from 'react-native';

import { addDays, fromKey } from './dates';
import type { Homework } from './types';

let queue: Promise<unknown> = Promise.resolve();

/** Programme un rappel la veille à 18 h pour les devoirs non faits. Renvoie false si c'est impossible. */
export function syncReminders(homework: Homework[], enabled: boolean): Promise<boolean> {
  const run = queue.then(() => schedule(homework, enabled)).catch(() => false);
  queue = run;
  return run;
}

async function schedule(homework: Homework[], enabled: boolean): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  // Chargé à la demande : ce module n'est que partiellement géré par Expo Go.
  const N = await import('expo-notifications');
  await N.cancelAllScheduledNotificationsAsync();
  if (!enabled) return true;
  if (Platform.OS === 'android') {
    await N.setNotificationChannelAsync('devoirs', {
      name: 'Devoirs',
      importance: N.AndroidImportance.DEFAULT,
    });
  }
  const { granted } = await N.requestPermissionsAsync();
  if (!granted) return false;

  const byDay = new Map<string, Homework[]>();
  for (const h of homework) if (!h.done) byDay.set(h.due, [...(byDay.get(h.due) ?? []), h]);
  const days = [...byDay.keys()].sort();
  let count = 0;
  for (const due of days) {
    const date = fromKey(addDays(due, -1));
    date.setHours(18, 0, 0, 0);
    if (date.getTime() <= Date.now() || count >= 50) continue; // iOS : 64 au maximum
    const list = byDay.get(due)!;
    await N.scheduleNotificationAsync({
      content: {
        title: `${list.length} devoir${list.length > 1 ? 's' : ''} pour demain`,
        body: list.map((h) => `${h.subject} : ${h.text}`).join('\n'),
      },
      trigger: { type: N.SchedulableTriggerInputTypes.DATE, date, channelId: 'devoirs' },
    });
    count++;
  }
  return true;
}
