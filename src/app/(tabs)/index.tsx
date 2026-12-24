import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { Month } from '@/components/month';
import {
  DayLessons, Empty, Header, HomeworkRow, PronoteSelector, PronoteWidget, RefreshBtn, type IconName,
} from '@/components/ui';
import { alert } from '@/lib/alert';
import {
  addDays, dayKey, fromKey, isoWeek, nextMarkedDay, pronoteDay, pronoteDue, pronoteShortDate, time,
} from '@/lib/dates';
import { press } from '@/lib/desktop';
import { homeEdtParams } from '@/lib/edt-navigation';
import { fmt } from '@/lib/grades';
import { page, useWide } from '@/lib/layout';
import { startMailWatch } from '@/lib/mail-watch';
import type { Homework } from '@/lib/types';
import { useStore } from '@/store';
import { makeStyles, useDark, useTheme } from '@/theme';

const browse = (url: string) =>
  void WebBrowser.openBrowserAsync(url).catch(() => alert('Page inaccessible', 'Aucun navigateur n’a pu l’ouvrir.'));

const SERVICES: { name: string; sub: string; icon: IconName; open: () => void }[] = [
  { name: 'Webmail Zimbra', sub: 'Consulter et envoyer tes mails UGA', icon: 'mail-outline', open: () => router.push('/mail') },
  { name: 'Contenus et ressources', sub: 'Tes cours et fichiers sur Moodle', icon: 'folder-open-outline', open: () => router.navigate('/cours') },
  { name: 'Intranet IUT', sub: 'Portail de l’IUT de Valence', icon: 'business-outline', open: () => browse('https://intranet.iut-valence.fr/') },
  { name: 'Impression UGA', sub: 'Imprimer sur le campus', icon: 'print-outline', open: () => browse('https://impression.univ-grenoble-alpes.fr/user') },
];

export default function Home() {
  const s = useStyles();
  const C = useTheme();
  const dark = useDark();
  const wide = useWide();
  const {
    lessons, homework, grades, memo, settings, today, now, syncing, syncErrors, syncedAt, refresh, set, wantMoodle, clearWantMoodle,
  } = useStore();

  const [editingMemo, setEditingMemo] = useState(false);
  const [draftMemo, setDraftMemo] = useState(memo);
  const [pickedDay, setPickedDay] = useState<string | null>(null);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);

  const handleHomePress = () => {
    scrollRef.current?.scrollTo({ y: 0, animated: true });
    setPickedDay(null);
    setCalendarOpen(false);
    void refresh();
  };

  useEffect(() => {
    if (!wantMoodle) return;
    clearWantMoodle();
    router.push('/moodle');
  }, [wantMoodle, clearWantMoodle]);

  useEffect(() => startMailWatch(() => router.navigate('/mail')), []);

  // Jour par défaut : aujourd'hui tant qu'il reste un cours, sinon le prochain jour de cours.
  const next = lessons.find((l) => l.end > now);
  const defaultDay = next ? dayKey(next.start) : today;
  const shownDay = pickedDay ?? defaultDay;
  const dayLessons = useMemo(
    () => lessons.filter((l) => dayKey(l.start) === shownDay),
    [lessons, shownDay],
  );
  const marked = useMemo(() => new Set(lessons.map((l) => dayKey(l.start))), [lessons]);

  // Accueil seulement : va au jour avec cours le plus proche, sans limiter le week-end ou les jours vides.
  const stepDay = (delta: -1 | 1) => {
    const hit = nextMarkedDay(shownDay, delta, marked);
    let k = hit ?? addDays(shownDay, delta);
    // Sans cours dans cette direction, conserve l'ancien repli pour ne pas bloquer les flèches.
    if (!hit) {
      for (let i = 0; i < 3; i++) {
        const dow = fromKey(k).getDay();
        if (dow !== 0 && dow !== 6) break;
        k = addDays(k, delta);
      }
    }
    setPickedDay(k === defaultDay ? null : k);
    setCalendarOpen(false);
  };

  const pickDay = (k: string) => {
    setPickedDay(k === defaultDay ? null : k);
    setCalendarOpen(false);
  };

  // Devoirs des 14 prochains jours (groupés par date d'échéance comme sur l'accueil Pronote).
  const homeworkGroups = useMemo(() => {
    const items = homework
      .filter((h) => h.due <= addDays(today, 14) && (!h.done || h.due >= today))
      .sort((a, b) => a.due.localeCompare(b.due))
      .slice(0, 6);
    const map = new Map<string, Homework[]>();
    for (const h of items) map.set(h.due, [...(map.get(h.due) ?? []), h]);
    return [...map];
  }, [homework, today]);

  const lastGrades = useMemo(
    () => [...grades].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8),
    [grades],
  );

  const openMemoEditor = () => {
    setDraftMemo(memo);
    setEditingMemo(true);
  };
  const saveMemo = () => {
    set('memo', () => draftMemo.trim());
    setEditingMemo(false);
  };

  const toggleTheme = () => {
    set('settings', (p) => ({ ...p, theme: dark ? 'light' : 'dark' }));
  };

  const penseBete = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Modifier le pense-bête"
      onPress={editingMemo ? undefined : openMemoEditor}
      style={[s.memo, wide && s.roundedCard]}>
      <View pointerEvents="none" style={s.memoWatermark}>
        <Ionicons name="bulb-outline" size={108} color={C.memoMark} />
      </View>
      <Text style={s.memoTitle}>Pense-bête</Text>
      {editingMemo ? (
        <View style={{ gap: 10 }}>
          <TextInput
            value={draftMemo}
            onChangeText={setDraftMemo}
            placeholder="Note un rappel rapide…"
            placeholderTextColor={C.memoPlaceholder}
            multiline
            autoFocus
            style={s.memoInput}
          />
          <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }}>
            <Pressable accessibilityRole="button" onPress={() => setEditingMemo(false)} style={s.memoBtnPlain}>
              <Text style={s.memoBtnPlainText}>Annuler</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={saveMemo} style={s.memoBtnSave}>
              <Text style={s.memoBtnSaveText}>Enregistrer</Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <Text style={[s.memoBody, !memo && { opacity: 0.65, fontStyle: 'italic' }]}>
          {memo || `${press} ici pour ajouter un pense-bête…`}
        </Text>
      )}
    </Pressable>
  );

  const workWidget = (
    <View style={wide && s.roundedCard}>
      <PronoteWidget
        title="Travail à faire pour les prochains jours"
        onMore={() => router.navigate('/devoirs')}
        watermark="pencil-outline">
        {syncErrors.moodle ? <Text style={s.widgetError}>{syncErrors.moodle}</Text> : null}
        {homeworkGroups.length ? (
          homeworkGroups.map(([due, items]) => {
            const late = due < today;
            return (
              <View key={due} style={{ marginBottom: 4 }}>
                <View style={[s.dueRibbon, late && { backgroundColor: C.redFill }]}>
                  <Text style={s.dueRibbonText}>
                    {late ? 'En retard · ' : 'Pour '}
                    <Text style={{ fontWeight: '700' }}>{pronoteDue(due)}</Text>
                  </Text>
                </View>
                {items.map((h) => (
                  <HomeworkRow
                    key={h.id}
                    item={h}
                    onToggle={() => set('homework', (l) => l.map((x) => (x.id === h.id ? { ...x, done: !x.done } : x)))}
                    onPress={h.source === 'perso' ? () => router.push({ pathname: '/devoir', params: { id: h.id } }) : undefined}
                  />
                ))}
              </View>
            );
          })
        ) : (
          <Empty text="Aucun travail à faire pour les 14 prochains jours" />
        )}
      </PronoteWidget>
    </View>
  );

  const timetableWidget = (
    <View style={wide && s.roundedCard}>
      <PronoteWidget
        onMore={() => router.navigate({ pathname: '/edt', params: homeEdtParams(shownDay) })}
        watermark="calendar-outline">
        {syncErrors.ade ? <Text style={s.widgetError}>{syncErrors.ade}</Text> : null}
        <View style={{ paddingHorizontal: 16, gap: 8, marginBottom: 6 }}>
          <PronoteSelector
            compact
            label={pronoteDay(shownDay)}
            onPrev={() => stepDay(-1)}
            onNext={() => stepDay(1)}
            onPress={() => setCalendarOpen((v) => !v)}
          />
          <Text style={s.weekLabel}>Semaine {isoWeek(shownDay)}</Text>
          {calendarOpen ? (
            <View style={s.calendarWrap}>
              <Month key={shownDay} value={shownDay} marked={marked} onChange={pickDay} />
            </View>
          ) : null}
        </View>
        {dayLessons.length ? (
          <DayLessons lessons={dayLessons} now={now} />
        ) : (
          <Empty text={syncing ? 'Chargement…' : 'Pas de cours ce jour'} />
        )}
      </PronoteWidget>
    </View>
  );

  const gradesWidget = (
    <View style={wide && s.roundedCard}>
      <PronoteWidget title="Dernières notes" onMore={() => router.navigate('/notes')} watermark="star-outline">
        {lastGrades.length ? (
          <View>
            {lastGrades.map((g) => (
              <Pressable
                key={g.id}
                accessibilityRole="button"
                onPress={() => router.push({ pathname: '/note', params: { id: g.id } })}
                style={s.gradeRow}>
                <View style={{ flex: 1, paddingRight: 10 }}>
                  <Text style={s.gradeSubject} numberOfLines={1}>{g.subject.toUpperCase()}</Text>
                  <Text style={s.gradeDate} numberOfLines={1}>
                    le {pronoteShortDate(g.date)}{g.title ? ` · ${g.title}` : ''}
                  </Text>
                </View>
                <View style={s.gradePill}>
                  <Text style={s.gradePillVal}>
                    {fmt(g.value)}
                    {g.outOf !== 20 ? <Text style={s.gradePillMax}> /{g.outOf}</Text> : null}
                  </Text>
                </View>
              </Pressable>
            ))}
          </View>
        ) : (
          <Empty text="Aucune note enregistrée" />
        )}
      </PronoteWidget>
    </View>
  );

  const servicesWidget = (
    <View style={wide && s.roundedCard}>
      <PronoteWidget title="Services UGA" watermark="calendar-number-outline">
        <View>
          {SERVICES.map((x) => (
            <Pressable key={x.name} accessibilityRole="button" onPress={x.open} style={s.serviceRow}>
              <View style={s.serviceBadge}>
                <Ionicons name={x.icon} size={20} color="#FFFFFF" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.serviceName}>{x.name}</Text>
                <Text style={s.serviceSub}>{x.sub}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={C.muted} />
            </Pressable>
          ))}
        </View>
      </PronoteWidget>
    </View>
  );

  const footer = (
    <View style={s.footer}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={dark ? 'Passer au thème clair' : 'Passer au thème sombre'}
        onPress={toggleTheme}
        style={s.themeCircle}>
        <Ionicons name={dark ? 'bulb-outline' : 'moon-outline'} size={22} color={C.footerText} />
      </Pressable>
      <View style={s.footerLinks}>
        <Pressable onPress={() => router.push('/reglages')}><Text style={s.footerLink}>Réglages</Text></Pressable>
        <Text style={s.footerPipe}>|</Text>
        <Pressable onPress={() => router.push('/moodle')}><Text style={s.footerLink}>Moodle</Text></Pressable>
        <Text style={s.footerPipe}>|</Text>
        <Pressable onPress={() => router.push('/mail')}><Text style={s.footerLink}>Webmail</Text></Pressable>
        <Text style={s.footerPipe}>|</Text>
        <Pressable onPress={() => router.push('/intranet')}><Text style={s.footerLink}>Intranet</Text></Pressable>
      </View>
      {syncedAt ? (
        <Text style={s.footerMeta}>
          Synchronisé le {pronoteShortDate(dayKey(syncedAt))} à {time(syncedAt)}
        </Text>
      ) : null}
      <Text style={s.footerBrand}>PRONOTE UGA</Text>
      <Text style={s.footerBrandSub}>IUT DE VALENCE · PROJET ÉTUDIANT NON OFFICIEL</Text>
      <Text style={s.footerSign}>Alex SOUPA · Mistral 5 Flash</Text>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header
        title="Page d’accueil"
        onHomePress={handleHomePress}
        right={<RefreshBtn busy={syncing} onPress={() => void refresh()} />}
      />
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={[s.scroll, wide && { padding: 18, gap: 16 }, wide && page(1180)]}
        refreshControl={<RefreshControl refreshing={syncing} onRefresh={refresh} colors={[C.green]} tintColor={C.green} />}>
        {settings.showMemo ? penseBete : null}
        {wide ? (
          <View style={{ flexDirection: 'row', gap: 16, alignItems: 'flex-start' }}>
            <View style={{ flex: 1, gap: 16 }}>{workWidget}{servicesWidget}</View>
            <View style={{ flex: 1, gap: 16 }}>{timetableWidget}{gradesWidget}</View>
          </View>
        ) : (
          <>
            {workWidget}
            {timetableWidget}
            {gradesWidget}
            {servicesWidget}
          </>
        )}
        {footer}
      </ScrollView>
    </View>
  );
}

const useStyles = makeStyles((C) => ({
  scroll: { gap: 12, paddingTop: 2 },
  roundedCard: { borderRadius: 10, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, borderColor: C.line },
  widgetError: { color: C.red, backgroundColor: C.redSoft, paddingHorizontal: 16, paddingVertical: 8, marginBottom: 8 },

  memo: {
    backgroundColor: C.memoBg,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 18,
    minHeight: 112,
    justifyContent: 'space-between',
    gap: 12,
    overflow: 'hidden',
    position: 'relative',
  },
  memoWatermark: { position: 'absolute', right: 8, bottom: -18 },
  memoTitle: { fontSize: 16, fontWeight: '700', color: C.memoTitle, textAlign: 'center' },
  memoBody: { fontSize: 15, color: C.memoText, lineHeight: 21 },
  memoInput: {
    backgroundColor: 'rgba(255,255,255,0.45)',
    borderRadius: 6,
    padding: 10,
    fontSize: 15,
    color: C.memoText,
    minHeight: 68,
    textAlignVertical: 'top',
  },
  memoBtnPlain: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 6 },
  memoBtnPlainText: { color: C.memoTitle, fontWeight: '600', fontSize: 13.5 },
  memoBtnSave: { backgroundColor: C.memoTitle, paddingHorizontal: 14, paddingVertical: 6, borderRadius: 6 },
  memoBtnSaveText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13.5 },

  dueRibbon: {
    backgroundColor: C.pill,
    alignSelf: 'flex-start',
    minWidth: '52%',
    paddingLeft: 16,
    paddingRight: 20,
    paddingVertical: 7,
    borderTopRightRadius: 8,
    borderBottomRightRadius: 8,
    marginTop: 6,
    marginBottom: 4,
  },
  dueRibbonText: { color: C.pillText, fontSize: 14.5 },

  weekLabel: { textAlign: 'center', fontSize: 14.5, fontWeight: '600', color: C.text, marginTop: 2 },
  calendarWrap: { width: '100%', maxWidth: 360, alignSelf: 'center', paddingTop: 4 },

  gradeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.line,
  },
  gradeSubject: { fontSize: 14.5, fontWeight: '700', color: C.text, letterSpacing: 0.2 },
  gradeDate: { fontSize: 13.5, color: C.muted, marginTop: 2 },
  gradePill: {
    backgroundColor: C.pill,
    minWidth: 88,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gradePillVal: { color: C.pillText, fontSize: 15, fontWeight: '700' },
  gradePillMax: { color: C.headerSub, fontSize: 13.5, fontWeight: '500' },

  serviceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.line,
  },
  serviceBadge: {
    width: 42,
    height: 42,
    borderRadius: 6,
    backgroundColor: C.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  serviceName: { fontSize: 15, fontWeight: '700', color: C.text },
  serviceSub: { fontSize: 13, color: C.muted, marginTop: 1 },

  footer: {
    backgroundColor: C.footerBg,
    paddingVertical: 22,
    paddingHorizontal: 16,
    alignItems: 'center',
    gap: 10,
    marginTop: 4,
  },
  themeCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    borderWidth: 1.5,
    borderColor: C.footerText,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  footerLinks: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 8 },
  footerLink: { color: C.footerText, fontSize: 12.5, fontWeight: '500' },
  footerPipe: { color: C.footerText, opacity: 0.45, fontSize: 12 },
  footerMeta: { color: C.footerText, opacity: 0.78, fontSize: 12 },
  footerBrand: { color: C.footerText, fontSize: 18, fontWeight: '800', letterSpacing: 2.2, marginTop: 4 },
  footerBrandSub: { color: C.footerText, opacity: 0.75, fontSize: 10, letterSpacing: 1 },
  footerSign: { color: C.footerText, opacity: 0.9, fontSize: 12.5, fontWeight: '600', marginTop: 4 },
}));
