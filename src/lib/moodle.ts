import { http } from './http';
import type { Homework } from './types';

export const MOODLE = 'https://cours.univ-grenoble-alpes.fr';
const SCHEME = 'moodlemobile';

export class TokenError extends Error {}

/** Page de connexion officielle ; `passport` permet de vérifier la réponse. */
export const launchUrl = (passport: string) =>
  `${MOODLE}/admin/tool/mobile/launch.php?service=moodle_mobile_app&passport=${encodeURIComponent(passport)}&urlscheme=${SCHEME}`;

export const isTokenUrl = (url: string) => /^moodlemobile:\/\/token=/i.test(url);

/** Décode « moodlemobile://token=base64(signature:::jeton:::jetonPrivé) ». */
export async function readToken(url: string, passport: string, md5: (s: string) => Promise<string>): Promise<string> {
  const raw = decodeURIComponent(url.slice(url.indexOf('token=') + 6)).replace(/[/#?]+$/, '');
  const [signature, token] = atob(raw).split(':::');
  if (!token || signature !== (await md5(MOODLE + passport)))
    throw new Error('Réponse de Moodle invalide, réessaie.');
  return token;
}

type Params = Record<string, string | number>;

export async function call<T>(token: string, fn: string, params: Params = {}): Promise<T> {
  const body = new URLSearchParams({ wstoken: token, wsfunction: fn, moodlewsrestformat: 'json' });
  for (const [k, v] of Object.entries(params)) body.append(k, String(v));
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 20000);
  let data: any;
  try {
    const r = await http(`${MOODLE}/webservice/rest/server.php`, {
      method: 'POST',
      credentials: 'omit',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
      signal: ctrl.signal,
    });
    // Le nom de la fonction aide à identifier un refus ; le corps de la requête, qui contient le jeton, n'est jamais journalisé.
    if (!r.ok) throw new Error(`erreur ${r.status} du serveur (${fn})`);
    data = await r.json();
  } catch (e) {
    throw ctrl.signal.aborted ? new Error('Moodle ne répond pas') : e;
  } finally {
    clearTimeout(timer);
  }
  if (data?.exception) {
    if (data.errorcode === 'invalidtoken') throw new TokenError('session expirée, reconnecte-toi');
    throw new Error(data.message ?? data.errorcode);
  }
  return data as T;
}

export type SiteInfo = { userid: number; firstname: string; fullname: string };
export const siteInfo = (t: string) => call<SiteInfo>(t, 'core_webservice_get_site_info');

/** Page Moodle où l'utilisateur peut réinitialiser ses clés (aucune API ne le permet). */
export const TOKENS_PAGE = `${MOODLE}/user/managetoken.php`;

/** Vrai seulement si Moodle confirme que le jeton n'existe plus. */
export async function isRevoked(t: string): Promise<boolean> {
  try {
    await siteInfo(t);
    return false;
  } catch (e) {
    if (e instanceof TokenError) return true;
    throw e;
  }
}

export type Course = { id: number; fullname: string; shortname: string; hidden?: boolean };
export const courses = (t: string, userid: number) => call<Course[]>(t, 'core_enrol_get_users_courses', { userid });

export type Content = { type: string; filename: string; fileurl: string; filesize?: number; mimetype?: string };
export type Module = { id: number; name: string; modname: string; url?: string; uservisible?: boolean; contents?: Content[] };
export type Section = { id: number; name: string; modules: Module[] };
export const courseContents = (t: string, courseid: number) =>
  call<Section[]>(t, 'core_course_get_contents', { courseid });

export type GradeItem = { id: number; itemname: string | null; itemtype: string; gradeformatted?: string; grademax?: number };
export async function courseGrades(t: string, courseid: number, userid: number): Promise<GradeItem[]> {
  const r = await call<{ usergrades: { gradeitems: GradeItem[] }[] }>(
    t, 'gradereport_user_get_grade_items', { courseid, userid });
  return (r.usergrades[0]?.gradeitems ?? []).filter((g) => g.itemname && g.gradeformatted && g.gradeformatted !== '-');
}

type Assign = { id: number; cmid: number; name: string; duedate: number; nosubmissions?: number };
type Event = {
  id: number; name: string; activityname?: string; modulename?: string; timesort: number;
  course?: { fullname: string };
};
type Status = { lastattempt?: { submission?: { status: string }; teamsubmission?: { status: string } } };

const DAY = 86400;

/** Échéances Moodle : devoirs à rendre (avec l'état « rendu ») et autres activités (tests…). */
export async function deadlines(t: string, nowMs: number, key: (d: Date) => string): Promise<Homework[]> {
  const now = Math.floor(nowMs / 1000);
  const [a, e] = await Promise.all([
    call<{ courses: { fullname: string; assignments: Assign[] }[] }>(t, 'mod_assign_get_assignments'),
    call<{ events: Event[] }>(t, 'core_calendar_get_action_events_by_timesort', { timesortfrom: now - 14 * DAY, limitnum: 50 }),
  ]);
  const list = a.courses.flatMap((c) =>
    c.assignments
      .filter((x) => x.duedate > now - 14 * DAY && x.duedate < now + 200 * DAY)
      .map((x) => ({ ...x, course: c.fullname })));

  const out: Homework[] = [];
  for (let i = 0; i < list.length; i += 5) {
    out.push(...(await Promise.all(list.slice(i, i + 5).map(async (x) => {
      const s = await call<Status>(t, 'mod_assign_get_submission_status', { assignid: x.id }).catch((err) => {
        if (err instanceof TokenError) throw err;
        return {} as Status; // état inconnu : le devoir reste affiché
      });
      const last = s.lastattempt;
      const done = last?.submission?.status === 'submitted' || last?.teamsubmission?.status === 'submitted';
      return {
        id: `moodle:assign:${x.id}`, code: '', subject: x.course, text: x.name,
        due: key(new Date(x.duedate * 1000)), done, source: 'moodle' as const,
      };
    }))));
  }
  for (const ev of e.events) {
    if (ev.modulename === 'assign') continue; // déjà traité ci-dessus
    out.push({
      id: `moodle:event:${ev.id}`, code: '', subject: ev.course?.fullname ?? 'Moodle',
      text: ev.activityname ?? ev.name, due: key(new Date(ev.timesort * 1000)), done: false, source: 'moodle',
    });
  }
  return out;
}

/** Le jeton n'est joint qu'aux fichiers pluginfile.php du Moodle de l'UGA. */
export function fileUrl(token: string, url: string): string {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    throw new Error('Fichier hébergé hors de Moodle.');
  }
  if (u.origin !== MOODLE || u.username || u.password) throw new Error('Fichier hébergé hors de Moodle.');
  if (!u.pathname.startsWith('/webservice/pluginfile.php/') && !u.pathname.startsWith('/pluginfile.php/'))
    throw new Error('Fichier hébergé hors de Moodle.');
  if (u.pathname.startsWith('/pluginfile.php/')) u.pathname = `/webservice${u.pathname}`;
  u.searchParams.set('token', token);
  return u.toString();
}
