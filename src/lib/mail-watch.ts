import { isRunningInExpoGo } from 'expo';
import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';

import { canNotifyMail, checkMail, mailNotifyOn, resetMailCheck } from './mail-check';
import { clear, save } from './storage';

export { canNotifyMail, mailNotifyOn, markMailSeen } from './mail-check';

const TASK = 'mail-check';
const CHANNEL = 'mail';

async function notify(id: string, title: string, body: string): Promise<void> {
  const N = await import('expo-notifications');
  await N.scheduleNotificationAsync({
    identifier: id,
    content: { title, body, data: { open: 'mail' } },
    trigger: Platform.OS === 'android' ? { channelId: CHANNEL } : null,
  });
}

const check = () => checkMail(notify);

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
  if (isRunningInExpoGo()) return 'Les notifications mail ne marchent que dans l’app installée.';
  if (!canNotifyMail()) return 'Connecte-toi d’abord au webmail avec « Rester connecté ».';
  const N = await import('expo-notifications');
  if (Platform.OS === 'android') {
    await N.setNotificationChannelAsync(CHANNEL, {
      name: 'Mails',
      importance: N.AndroidImportance.DEFAULT,
      lockscreenVisibility: N.AndroidNotificationVisibility.PRIVATE, // contenu masqué si le téléphone est réglé ainsi
    });
  }
  if (!(await N.requestPermissionsAsync()).granted) return 'Autorise les notifications pour l’app, puis réessaie.';
  if ((await BackgroundTask.getStatusAsync()) !== BackgroundTask.BackgroundTaskStatus.Available)
    return 'Le téléphone interdit les tâches en arrière-plan pour l’app.';
  await register();
  // Repart des mails présents maintenant ; une panne ici est sans gravité.
  resetMailCheck();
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
