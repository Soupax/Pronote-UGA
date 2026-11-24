import {
  createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode,
} from 'react';
import { AppState } from 'react-native';

import { dayKey, fromKey } from './lib/dates';
import { mergeLessons, mergeMoodle, parseAde, parseMoodle } from './lib/ical';
import { syncReminders } from './lib/notifications';
import { load, loadSecret, save, saveSecret } from './lib/storage';
import type { Grade, Homework, Lesson, Settings, UeCoefs } from './lib/types';

type Data = {
  lessons: Lesson[];
  homework: Homework[];
  grades: Grade[];
  coefs: Record<string, UeCoefs>;
  settings: Settings;
  syncedAt: number;
};

const month = new Date().getMonth();
const EMPTY: Data = {
  lessons: [],
  homework: [],
  grades: [],
  coefs: {},
  settings: {
    name: 'Alex',
    group: 'BUT1 R&T · TD2 TP4',
    semester: month >= 1 && month <= 6 ? 2 : 1,
    reminders: false,
  },
  syncedAt: 0,
};

const KEYS = Object.keys(EMPTY) as (keyof Data)[];

function readAll(): Data {
  const data = { ...EMPTY };
  for (const k of KEYS) {
    const raw = load(k);
    if (raw) (data as any)[k] = JSON.parse(raw);
  }
  return data;
}

const DEFAULT_ADE = process.env.EXPO_PUBLIC_ADE_ICS_URL ?? '';

async function download(url: string): Promise<string> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 20000);
  try {
    const r = await fetch(url, { signal: ctrl.signal });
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
  adeUrl: string;
  moodleUrl: string;
  syncing: boolean;
  syncError: string;
  today: string;
  now: number;
  set: <K extends keyof Data>(key: K, fn: (prev: Data[K]) => Data[K]) => void;
  setUrls: (ade: string, moodle: string) => void;
  refresh: () => Promise<void>;
};

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<Data>(readAll);
  const [urls, setUrlState] = useState(() => ({
    ade: loadSecret('adeUrl') ?? DEFAULT_ADE,
    moodle: loadSecret('moodleUrl') ?? '',
  }));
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

  const { ade, moodle } = urls;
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
        errors.push(`${label} : ${e instanceof Error ? e.message : 'échec'}`);
      }
    };
    if (ade) {
      await attempt('Emploi du temps', async () => {
        const fresh = parseAde(await download(ade));
        if (!fresh.length) throw new Error('agenda vide, anciens cours conservés');
        set('lessons', (old) => mergeLessons(old, fresh, fromKey(today).getTime()));
        set('syncedAt', () => Date.now());
      });
    }
    if (moodle) {
      await attempt('Moodle', async () => {
        const fresh = parseMoodle(await download(moodle), dayKey);
        set('homework', (old) => mergeMoodle(old, fresh, today));
      });
    }
    setSyncError(errors.join('\n'));
    setSyncing(false);
    busy.current = false;
  }, [ade, moodle, set]);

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

  const setUrls = useCallback((a: string, m: string) => {
    saveSecret('adeUrl', a);
    saveSecret('moodleUrl', m);
    setUrlState({ ade: a, moodle: m });
  }, []);

  const value = useMemo<Store>(
    () => ({
      ...data, adeUrl: ade, moodleUrl: moodle, syncing, syncError, now,
      today: dayKey(now), set, setUrls, refresh,
    }),
    [data, ade, moodle, syncing, syncError, now, set, setUrls, refresh],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('StoreProvider manquant');
  return s;
}

export type Subject = { code: string; subject: string };

/** Matières connues par l'emploi du temps, les devoirs et les notes. */
export function useSubjects(): Subject[] {
  const { lessons, grades, homework } = useStore();
  return useMemo(() => {
    const map = new Map<string, string>();
    for (const x of [...lessons, ...grades, ...homework])
      if (x.code && !map.has(x.code)) map.set(x.code, x.subject);
    return [...map]
      .map(([code, subject]) => ({ code, subject }))
      .sort((a, b) => a.code.localeCompare(b.code));
  }, [lessons, grades, homework]);
}

export const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
