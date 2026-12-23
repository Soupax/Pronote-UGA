import { addDays, fromKey } from './dates';
import { desktop } from './desktop';
import type { Homework } from './types';

// Sur ordinateur : rappels gardés en mémoire et vérifiés chaque minute, tant que l'app tourne.
// L'heure est relue à chaque fois : une mise en veille ne décale pas le rappel.

type Reminder = { at: number; due: string; title: string; body: string };

let pending: Reminder[] = [];
let timer: ReturnType<typeof setInterval> | undefined;
const LATE = 3 * 3600000; // ordinateur allumé après 18 h : rappel encore utile jusqu'à 21 h
const shown = new Map<string, number>(); // rappels déjà affichés, pour ne pas les dupliquer à chaque synchronisation

function tick(): void {
  const now = Date.now();
  const ready = pending.filter((r) => r.at <= now);
  pending = pending.filter((r) => r.at > now);
  for (const r of ready) {
    const id = `devoirs-${r.due}`;
    if (now - r.at < LATE && !shown.has(id)) {
      shown.set(id, r.at);
      desktop?.notify({ id, title: r.title, body: r.body, open: '/devoirs' });
    }
  }
  if (!pending.length) {
    clearInterval(timer);
    timer = undefined;
  }
}

/** Programme un rappel la veille à 18 h pour les devoirs non faits. Renvoie '' si c'est réussi, sinon la raison. */
export async function syncReminders(homework: Homework[], enabled: boolean): Promise<string> {
  pending = [];
  clearInterval(timer);
  timer = undefined;
  if (!enabled) return '';
  if (!desktop) return 'Rappels disponibles dans l’app pour téléphone ou ordinateur.';

  const now = Date.now();
  for (const [id, at] of shown) if (at < now - LATE) shown.delete(id);
  const byDay = new Map<string, Homework[]>();
  for (const h of homework) if (!h.done) byDay.set(h.due, [...(byDay.get(h.due) ?? []), h]);
  for (const due of [...byDay.keys()].sort()) {
    const date = fromKey(addDays(due, -1));
    date.setHours(18, 0, 0, 0);
    const at = date.getTime();
    // Un rappel de 18 h reste utile jusqu'à 21 h, même si l'app vient d'être ouverte.
    if (at < now - LATE) continue;
    const list = byDay.get(due)!;
    pending.push({
      at,
      due,
      title: `${list.length} devoir${list.length > 1 ? 's' : ''} pour demain`,
      body: list.map((h) => `${h.subject} : ${h.text}`).join('\n'),
    });
  }
  if (pending.length) {
    timer = setInterval(tick, 60000);
    tick(); // affiche tout de suite un rappel de 18 h encore dans sa fenêtre de trois heures
  }
  return '';
}
