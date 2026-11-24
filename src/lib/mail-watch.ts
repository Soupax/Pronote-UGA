import { isRunningInExpoGo } from 'expo';
import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';

import { keptAccount, unreadInbox } from './mail';
import { clear, load, save } from './storage';
import { LoginError, SessionError, type MailSummary } from './zimbra';

const TASK = 'mail-check';
const CHANNEL = 'mail';

// Clés : mailNotify (choix), mailSeen (date du dernier mail connu), mailExpired (expiration déjà signalée).
export const mailNotifyOn = (): boolean => load('mailNotify') === '1';

/** Il faut une session gardée sur le téléphone : sans elle, rien ne peut tourner en arrière-plan. */
export const canNotifyMail = (): boolean => keptAccount() !== '';

/** Mails déjà affichés dans l'app : inutile de les notifier. */
export function markMailSeen(list: MailSummary[]): void {
  const latest = Math.max(0, ...list.map((m) => m.date));
  if (latest > Number(load('mailSeen') ?? 0)) save('mailSeen', String(latest));
}

async function notify(id: string, title: string, body: string): Promise<void> {
  const N = await import('expo-notifications');
  await N.scheduleNotificationAsync({
    identifier: id,
    content: { title, body, data: { open: 'mail' } },
    trigger: { channelId: CHANNEL },
  });
}

async function check(): Promise<void> {
  const account = keptAccount();
  if (!mailNotifyOn() || !account) return;
  let list: MailSummary[];
  try {
    list = await unreadInbox();
  } catch (e) {
    // Signalé une seule fois ; les pannes de réseau restent silencieuses.
    if ((e instanceof SessionError || e instanceof LoginError) && load('mailExpired') !== '1') {
      save('mailExpired', '1');
      await notify('mail-expired', 'Session webmail expirée', 'Reconnecte-toi pour recevoir à nouveau les notifications.');
    }
    return;
  }
  // Désactivé, déconnecté ou changé de compte pendant la vérification.
  if (!mailNotifyOn() || keptAccount() !== account) return;
  clear('mailExpired');
  const seen = load('mailSeen');
  if (seen === null) save('mailSeen', '1'); // point de départ : les mails déjà présents ne sont pas annoncés
  const fresh = seen === null ? [] : list.filter((m) => m.date > Number(seen));
  markMailSeen(list);
  if (fresh.length > 3) await notify('mail-many', `${fresh.length} nouveaux mails`, fresh.map((m) => m.who).join(', '));
  else for (const m of fresh) await notify(`mail-${m.id}`, m.who, m.subject);
}

TaskManager.defineTask(TASK, async () => {
  try {
    await check();
    return BackgroundTask.BackgroundTaskResult.Success;
  } catch {
    return BackgroundTask.BackgroundTaskResult.Failed;
  }
});

async function register(): Promise<void> {
  if (!(await TaskManager.isTaskRegisteredAsync(TASK)))
    await BackgroundTask.registerTaskAsync(TASK, { minimumInterval: 15 });
}

/** Renvoie le motif si c'est impossible, sinon ''. */
export async function setMailNotify(on: boolean): Promise<string> {
  if (!on) {
    clear('mailNotify');
    if (!isRunningInExpoGo() && (await TaskManager.isTaskRegisteredAsync(TASK))) await BackgroundTask.unregisterTaskAsync(TASK);
    return '';
  }
  if (isRunningInExpoGo()) return 'Les notifications mail ne marchent que dans l’APK.';
  if (!canNotifyMail()) return 'Connecte-toi d’abord au webmail avec « Rester connecté ».';
  const N = await import('expo-notifications');
  await N.setNotificationChannelAsync(CHANNEL, {
    name: 'Mails',
    importance: N.AndroidImportance.DEFAULT,
    lockscreenVisibility: N.AndroidNotificationVisibility.PRIVATE, // contenu masqué si le téléphone est réglé ainsi
  });
  if (!(await N.requestPermissionsAsync()).granted) return 'Autorise les notifications pour l’app, puis réessaie.';
  if ((await BackgroundTask.getStatusAsync()) !== BackgroundTask.BackgroundTaskStatus.Available)
    return 'Le téléphone interdit les tâches en arrière-plan pour l’app.';
  await register();
  // Repart des mails présents maintenant ; une panne ici est sans gravité.
  clear('mailSeen');
  clear('mailExpired');
  save('mailNotify', '1');
  void check().catch(() => {});
  return '';
}

/** Au démarrage : remet la tâche si le système l'a oubliée, et ouvre le webmail au toucher d'une notification. */
export function startMailWatch(openMail: () => void): () => void {
  if (isRunningInExpoGo()) return () => {};
  let stop = () => {};
  let live = true;
  void (async () => {
    if (mailNotifyOn()) await register().catch(() => {});
    const N = await import('expo-notifications');
    if (!live) return;
    const handle = (r: { notification: { request: { content: { data?: Record<string, unknown> } } } } | null) => {
      if (r?.notification.request.content.data?.open !== 'mail') return;
      N.clearLastNotificationResponse();
      openMail();
    };
    handle(N.getLastNotificationResponse());
    const sub = N.addNotificationResponseReceivedListener(handle);
    stop = () => sub.remove();
  })().catch(() => {});
  return () => {
    live = false;
    stop();
  };
}
