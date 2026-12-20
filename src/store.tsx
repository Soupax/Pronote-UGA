import {
  createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode,
} from 'react';
import { AppState } from 'react-native';

import { dayKey, fromKey } from './lib/dates';
import { S1 } from './lib/s1';
import { adeUrl as urlOf, canonCode, groupOf, mergeLessons, mergeMoodle, parseAde } from './lib/ical';
import { mergeImported, parseNotes, toImported } from './lib/intranet';
import { fetchNotesPage } from './lib/intranet-http';
import { courses as fetchCourses, deadlines, siteInfo, TokenError, type Course } from './lib/moodle';
import { syncReminders } from './lib/notifications';
import { purgeCache } from './lib/cache';
import { http } from './lib/http';
import { clearSecret, load, loadSecret, save, saveSecret } from './lib/storage';
import type { Grade, Homework, Lesson, Settings, UeCoefs } from './lib/types';

type Data = {
  lessons: Lesson[];
  homework: Homework[];
  grades: Grade[];
  coefs: Record<string, UeCoefs>;
  settings: Settings;
  syncedAt: number;
  adeId: string;
  courses: Course[];
  moodleUser: number;
  /** Notes de l'intranet supprimées dans l'app : elles ne reviennent pas. */
  intranetHidden: string[];
  /** Dernière récupération des notes de l'intranet. */
  notesSyncedAt: number;
  /** Pense-bête personnel affiché sur l'accueil. */
  memo: string;
  /** URI locale ou data URL de la photo de profil choisie par l'utilisateur. */
  avatar: string;
};

const month = new Date().getMonth();
const EMPTY: Data = {
  lessons: [],
  homework: [],
  grades: [],
  coefs: {},
  settings: {
    name: '',
    lastName: '',
    theme: 'auto',
    group: '',
    semester: month >= 1 && month <= 6 ? 2 : 1,
    reminders: false,
  },
  syncedAt: 0,
  adeId: '',
  courses: [],
  moodleUser: 0,
  intranetHidden: [],
  notesSyncedAt: 0,
  memo: '',
  avatar: '',
};

const KEYS = Object.keys(EMPTY) as (keyof Data)[];

function readAll(): Data {
  const data = { ...EMPTY };
  for (const k of KEYS) {
    const raw = load(k);
    if (raw) (data as any)[k] = JSON.parse(raw);
  }
  data.settings = { ...EMPTY.settings, ...data.settings }; // réglages ajoutés depuis
  // Anciennes données enregistrées avec les codes abrégés d'ADE.
  const fix = <T extends { code: string }>(list: T[]) => list.map((x) => ({ ...x, code: canonCode(x.code) }));
  data.lessons = fix(data.lessons);
  data.homework = fix(data.homework);
  data.grades = fix(data.grades);
  return data;
}

/** Nom de la matière : catalogue du S1, sinon emploi du temps, sinon le code. */
const subjectName = (code: string, lessons: Lesson[]) =>
  S1.find((x) => x.code === code)?.name ?? lessons.find((l) => l.code === code)?.subject ?? code;

async function download(url: string): Promise<string> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 20000);
  try {
    const r = await http(url, { credentials: 'omit', signal: ctrl.signal });
    if (r.status === 404) throw new Error('aucun emploi du temps avec cet identifiant');
    if (!r.ok) throw new Error(`erreur ${r.status} du serveur`);
    return await r.text();
  } catch (e) {
    if (ctrl.signal.aborted) throw new Error('le serveur ne répond pas');
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

type Store = Data & {
  moodleToken: string;
  syncing: boolean;
  syncError: string;
  today: string;
  now: number;
  set: <K extends keyof Data>(key: K, fn: (prev: Data[K]) => Data[K]) => void;
  /** Vérifie l'identifiant auprès du serveur avant de l'enregistrer. */
  connectAde: (id: string, setup?: { thenMoodle: boolean; name: string; lastName: string }) => Promise<void>;
  /** Ouvrir la connexion Moodle juste après le premier démarrage. */
  wantMoodle: boolean;
  clearWantMoodle: () => void;
  connectMoodle: (token: string) => Promise<void>;
  disconnectMoodle: () => void;
  /**
   * Après la connexion dans la page officielle : lit les notes et les fusionne, ou échoue si la session
   * n'est pas ouverte. La page de connexion ferme ensuite la session.
   */
  importIntranet: () => Promise<void>;
  /** Bilan de la dernière récupération, le temps que l'app reste ouverte. */
  lastImport: { added: number; updated: number } | null;
  refresh: () => Promise<void>;
};

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<Data>(readAll);
  const [moodleToken, setToken] = useState(() => loadSecret('moodleToken') ?? '');
  const [wantMoodle, setWantMoodle] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState('');
  const [lastImport, setLastImport] = useState<Store['lastImport']>(null);
  const [now, setNow] = useState(() => Date.now());
  const busy = useRef(false);
  const queued = useRef<(() => Promise<void>) | null>(null); // connexion faite pendant une actualisation
  const lastToken = useRef('');

  // Enregistre uniquement ce qui a changé.
  const saved = useRef(data);
  useEffect(() => {
    for (const k of KEYS) if (saved.current[k] !== data[k]) save(k, JSON.stringify(data[k]));
    saved.current = data;
  }, [data]);

  const set = useCallback<Store['set']>((key, fn) => {
    setData((d) => ({ ...d, [key]: fn(d[key]) }));
  }, []);

  const forgetMoodle = useCallback(() => {
    void clearSecret('moodleToken');
    purgeCache(0, ['moodle']);
    setToken('');
  }, []);

  const { adeId, moodleUser } = data;
  const refresh = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    setSyncing(true);
    const errors: string[] = [];
    const today = dayKey(Date.now());
    const attempt = async (label: string, fn: () => Promise<void>) => {
      try {
        await fn();
      } catch (e) {
        // Seulement si ce jeton n'a pas été remplacé entre-temps.
        if (e instanceof TokenError && loadSecret('moodleToken') === moodleToken) forgetMoodle();
        errors.push(`${label} : ${e instanceof Error ? e.message : 'échec'}`);
      }
    };
    if (adeId) {
      await attempt('Emploi du temps', async () => {
        const fresh = parseAde(await download(urlOf(adeId)));
        if (!fresh.length) throw new Error('agenda vide, anciens cours conservés');
        // Réponse ignorée si l'emploi du temps a changé pendant le chargement.
        setData((d) => d.adeId !== adeId ? d : {
          ...d, lessons: mergeLessons(d.lessons, fresh, fromKey(today).getTime()), syncedAt: Date.now(),
        });
      });
    }
    if (moodleToken && moodleUser) {
      await attempt('Moodle', async () => {
        const [list, fresh] = await Promise.all([
          fetchCourses(moodleToken, moodleUser),
          deadlines(moodleToken, Date.now(), dayKey),
        ]);
        // Réponse ignorée si l'utilisateur s'est déconnecté pendant le chargement.
        setData((d) => d.moodleUser !== moodleUser ? d : {
          ...d, courses: list.filter((c) => !c.hidden), homework: mergeMoodle(d.homework, fresh, today),
        });
      });
    }
    setSyncError(errors.join('\n'));
    setSyncing(false);
    busy.current = false;
    const next = queued.current;
    queued.current = null;
    if (next) void next();
  }, [adeId, moodleToken, moodleUser, forgetMoodle]);

  // Ménage : tout au démarrage, puis ce qui a plus d'une heure à chaque retour dans l'app.
  useEffect(() => {
    purgeCache();
    void clearSecret('moodleUrl'); // lien iCal de la V1, devenu inutile
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') purgeCache(3600000);
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    // Jeton perdu : rien de nouveau à charger, et le message d'erreur doit rester affiché.
    const dropped = lastToken.current !== '' && moodleToken === '';
    lastToken.current = moodleToken;
    if (dropped) queued.current = null;
    else if (busy.current) queued.current = refresh;
    else void refresh();
    const tick = setInterval(() => setNow(Date.now()), 60000);
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') {
        setNow(Date.now());
        void refresh();
      }
    });
    return () => {
      clearInterval(tick);
      sub.remove();
    };
  }, [refresh, moodleToken]);

  const { homework, settings } = data;
  useEffect(() => {
    const t = setTimeout(() => void syncReminders(homework, settings.reminders), 800);
    return () => clearTimeout(t);
  }, [homework, settings.reminders]);

  const connectAde = useCallback(async (id: string, setup?: { thenMoodle: boolean; name: string; lastName: string }) => {
    const text = await download(urlOf(id));
    const fresh = parseAde(text);
    if (!fresh.length) throw new Error('cet emploi du temps est vide');
    const group = groupOf(text);
    setWantMoodle(setup?.thenMoodle ?? false);
    setData((d) => ({
      ...d,
      adeId: id,
      // Autre emploi du temps : l'historique de l'ancien ne doit pas s'y mélanger.
      lessons: d.adeId && d.adeId !== id
        ? fresh
        : mergeLessons(d.lessons, fresh, fromKey(dayKey(Date.now())).getTime()),
      settings: {
        ...d.settings,
        ...(setup ? { name: setup.name, lastName: setup.lastName } : {}),
        group: group || d.settings.group,
      },
      syncedAt: Date.now(),
    }));
  }, []);

  const clearWantMoodle = useCallback(() => setWantMoodle(false), []);

  const connectMoodle = useCallback(async (token: string) => {
    const info = await siteInfo(token);
    saveSecret('moodleToken', token);
    setSyncError('');
    setData((d) => ({
      ...d,
      moodleUser: info.userid,
      settings: { ...d.settings, name: d.settings.name || info.firstname },
    }));
    setToken(token);
  }, []);

  const disconnectMoodle = useCallback(() => {
    forgetMoodle();
    setSyncError('');
    setData((d) => ({
      ...d,
      courses: [],
      moodleUser: 0,
      homework: d.homework.filter((h) => h.source !== 'moodle'),
    }));
  }, [forgetMoodle]);

  // Une note déjà importée garde sa matière, son intitulé et son coefficient : seule sa valeur suit l'intranet.
  const importIntranet = useCallback(async () => {
    const fresh = toImported(parseNotes(await fetchNotesPage()), dayKey(Date.now()));
    const merge = (d: Data) => mergeImported(d.grades, fresh, d.intranetHidden, (c) => subjectName(c, d.lessons));
    const before = saved.current;
    const after = merge(before);
    setData((d) => ({ ...d, grades: merge(d), notesSyncedAt: Date.now() }));
    setLastImport({ added: after.length - before.grades.length, updated: before.grades.filter((g, i) => after[i] !== g).length });
  }, []);

  const value = useMemo<Store>(
    () => ({
      ...data, moodleToken, wantMoodle, clearWantMoodle, syncing, syncError, now,
      today: dayKey(now), set, connectAde, connectMoodle, disconnectMoodle, importIntranet, lastImport, refresh,
    }),
    [data, moodleToken, wantMoodle, clearWantMoodle, syncing, syncError, now, set, connectAde, connectMoodle, disconnectMoodle,
      importIntranet, lastImport, refresh],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('StoreProvider manquant');
  return s;
}

export type Subject = { code: string; subject: string };

/** Matières de l'emploi du temps, des devoirs, des notes et du catalogue S1. */
export function useSubjects(): Subject[] {
  const { lessons, grades, homework } = useStore();
  return useMemo(() => {
    const map = new Map<string, string>();
    const catalog = S1.map((x) => ({ code: x.code, subject: x.name }));
    for (const x of [...lessons, ...grades, ...homework, ...catalog])
      if (x.code && !map.has(x.code)) map.set(x.code, x.subject);
    return [...map]
      .map(([code, subject]) => ({ code, subject }))
      .sort((a, b) => a.code.localeCompare(b.code));
  }, [lessons, grades, homework]);
}

export const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
