import {
  createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode,
} from 'react';
import { AppState } from 'react-native';

import { dayKey, fromKey } from './lib/dates';
import { S1 } from './lib/s1';
import { adeUrl as urlOf, canonCode, groupOf, mergeLessons, mergeMoodle, parseAde } from './lib/ical';
import { courses as fetchCourses, deadlines, siteInfo, TokenError, type Course } from './lib/moodle';
import { syncReminders } from './lib/notifications';
import { purgeCache } from './lib/cache';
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
    theme: 'light',
    group: '',
    semester: month >= 1 && month <= 6 ? 2 : 1,
    reminders: false,
  },
  syncedAt: 0,
  adeId: '',
  courses: [],
  moodleUser: 0,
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

async function download(url: string): Promise<string> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 20000);
  try {
    const r = await fetch(url, { signal: ctrl.signal });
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
  refresh: () => Promise<void>;
};

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<Data>(readAll);
  const [moodleToken, setToken] = useState(() => loadSecret('moodleToken') ?? '');
  const [wantMoodle, setWantMoodle] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState('');
  const [now, setNow] = useState(() => Date.now());
  const busy = useRef(false);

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
    clearSecret('moodleToken');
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
        if (e instanceof TokenError) forgetMoodle();
        errors.push(`${label} : ${e instanceof Error ? e.message : 'échec'}`);
      }
    };
    if (adeId) {
      await attempt('Emploi du temps', async () => {
        const fresh = parseAde(await download(urlOf(adeId)));
        if (!fresh.length) throw new Error('agenda vide, anciens cours conservés');
        set('lessons', (old) => mergeLessons(old, fresh, fromKey(today).getTime()));
        set('syncedAt', () => Date.now());
      });
    }
    if (moodleToken && moodleUser) {
      await attempt('Moodle', async () => {
        const [list, fresh] = await Promise.all([
          fetchCourses(moodleToken, moodleUser),
          deadlines(moodleToken, Date.now(), dayKey),
        ]);
        set('courses', () => list.filter((c) => !c.hidden));
        set('homework', (old) => mergeMoodle(old, fresh, today));
      });
    }
    setSyncError(errors.join('\n'));
    setSyncing(false);
    busy.current = false;
  }, [adeId, moodleToken, moodleUser, set, forgetMoodle]);

  // Ménage : tout au démarrage, puis ce qui a plus d'une heure à chaque retour dans l'app.
  useEffect(() => {
    purgeCache();
    clearSecret('moodleUrl'); // lien iCal de la V1, devenu inutile
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') purgeCache(3600000);
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    void refresh();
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
  }, [refresh]);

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

  const value = useMemo<Store>(
    () => ({
      ...data, moodleToken, wantMoodle, clearWantMoodle, syncing, syncError, now,
      today: dayKey(now), set, connectAde, connectMoodle, disconnectMoodle, refresh,
    }),
    [data, moodleToken, wantMoodle, clearWantMoodle, syncing, syncError, now, set, connectAde, connectMoodle, disconnectMoodle, refresh],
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
