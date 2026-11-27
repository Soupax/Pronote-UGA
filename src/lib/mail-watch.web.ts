import { desktop } from './desktop';
import { canNotifyMail, checkMail, mailNotifyOn, resetMailCheck } from './mail-check';
import { clear, save } from './storage';

export { canNotifyMail, mailNotifyOn, markMailSeen } from './mail-check';

// Sur ordinateur : vérification toutes les 15 minutes, tant que l'app tourne (même réduite).
const EVERY = 15 * 60000;

let timer: ReturnType<typeof setInterval> | undefined;

async function notify(id: string, title: string, body: string): Promise<void> {
  desktop?.notify({ id, title, body, open: '/mail' });
}

const check = () => void checkMail(notify).catch(() => {});

function run(on: boolean): void {
  clearInterval(timer);
  timer = on ? setInterval(check, EVERY) : undefined;
}

/** Renvoie le motif si c'est impossible, sinon ''. */
export async function setMailNotify(on: boolean): Promise<string> {
  if (!on) {
    clear('mailNotify');
    run(false);
    return '';
  }
  if (!desktop) return 'Disponible dans l’app pour téléphone ou ordinateur.';
  if (!canNotifyMail()) return 'Connecte-toi d’abord au webmail avec « Rester connecté ».';
  // Repart des mails présents maintenant ; une panne ici est sans gravité.
  resetMailCheck();
  save('mailNotify', '1');
  run(true);
  check();
  return '';
}

/** Au démarrage. Le clic sur une notification est traité par le cadre de l'app (components/frame). */
export function startMailWatch(_openMail: () => void): () => void {
  if (!desktop || !mailNotifyOn()) return () => {};
  run(true);
  check();
  return () => run(false);
}
