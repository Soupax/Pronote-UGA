import { Platform } from 'react-native';

import { addDays, fromKey } from './dates';
import type { Homework } from './types';

let queue: Promise<unknown> = Promise.resolve();

/** Programme un rappel la veille à 18 h pour les devoirs non faits. Renvoie '' si c'est réussi, sinon la raison. */
export function syncReminders(homework: Homework[], enabled: boolean): Promise<string> {
  const run = queue.then(() => schedule(homework, enabled))
    .catch(() => 'Impossible de programmer les rappels sur cet appareil.');
  queue = run;
  return run;
}

async function schedule(homework: Homework[], enabled: boolean): Promise<string> {
  if (Platform.OS === 'web') return 'Rappels indisponibles dans ce navigateur.';
  // Chargé à la demande : ce module n'est que partiellement géré par Expo Go.
  const N = await import('expo-notifications');
  if (!enabled) {
    await N.cancelAllScheduledNotificationsAsync();
    return '';
  }
  if (Platform.OS === 'android') {
    await N.setNotificationChannelAsync('devoirs', {
      name: 'Devoirs',
      importance: N.AndroidImportance.DEFAULT,
    });
  }
  const { granted } = await N.requestPermissionsAsync();
  if (!granted) return 'Autorise les notifications pour l’app, puis réessaie.';

  if (Platform.OS === 'android') {
    // Sans cette autorisation, Android peut décaler le rappel de 18 h pour économiser la batterie.
    const exact = await N.getExactAlarmPermissionsAsync();
    if (!exact.granted) {
      const asked = await N.requestExactAlarmPermissionsAsync();
      if (!asked.granted) return 'Autorise les alarmes exactes pour que le rappel arrive à 18 h, puis réessaie.';
    }
  }

  // Ne rien annuler avant les autorisations : un refus ne doit pas supprimer les rappels existants.
  await N.cancelAllScheduledNotificationsAsync();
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
  return '';
}
