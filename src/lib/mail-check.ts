import { keptAccount, unreadInbox } from './mail';
import { clear, load, save } from './storage';
import { LoginError, SessionError, type MailSummary } from './zimbra';

// Vérification des nouveaux mails, commune au téléphone (tâche Android) et à l'ordinateur (minuterie).
// Clés : mailNotify (choix), mailSeen (date du dernier mail connu), mailExpired (expiration déjà signalée).

export type Notify = (id: string, title: string, body: string) => Promise<void>;

export const mailNotifyOn = (): boolean => load('mailNotify') === '1';

/** Il faut une session gardée : sans elle, rien ne peut tourner en arrière-plan. */
export const canNotifyMail = (): boolean => keptAccount() !== '';

/** Mails déjà affichés dans l'app : inutile de les notifier. */
export function markMailSeen(list: MailSummary[]): void {
  const latest = Math.max(0, ...list.map((m) => m.date));
  if (latest > Number(load('mailSeen') ?? 0)) save('mailSeen', String(latest));
}

/** Les mails déjà présents ne seront pas annoncés. */
export function resetMailCheck(): void {
  clear('mailSeen');
  clear('mailExpired');
}

export async function checkMail(notify: Notify): Promise<void> {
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
