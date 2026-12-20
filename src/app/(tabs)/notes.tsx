import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMemo, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button, Empty, Fab, Header, PronoteSelector, PronoteTabs } from '@/components/ui';
import { dayKey, pronoteDateParts, pronoteShortDate, time } from '@/lib/dates';
import { press } from '@/lib/desktop';
import { fmt, overall, poleAverage, semesterOf, subjectAverages, ueAverage, ueCoefs, type SubjectAverage } from '@/lib/grades';
import { page, useWide } from '@/lib/layout';
import { S1, UE_NAMES } from '@/lib/s1';
import type { Grade } from '@/lib/types';
import { useStore } from '@/store';
import { makeStyles, subjectColor, useTheme } from '@/theme';

const UE = [0, 1, 2] as const;

const plural = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`;

function intranetStatus(at: number, last: { added: number; updated: number } | null, any: boolean, today: string): string {
  if (!at) return 'Connecte-toi le temps de récupérer tes notes : elles sont rangées par matière, puis la session est fermée.';
  const when = `${dayKey(at) === today ? '' : `le ${pronoteShortDate(dayKey(at))} `}à ${time(at)}`;
  if (!any) return `Aucune note publiée sur l’intranet (vérifié ${when}).`;
  const done = !last ? '' : last.added || last.updated
    ? ` : ${[last.added ? plural(last.added, 'nouvelle note', 'nouvelles notes') : '', last.updated ? plural(last.updated, 'note mise à jour', 'notes mises à jour') : ''].filter(Boolean).join(', ')}`
    : ' : rien de nouveau';
  return `Dernière récupération ${when}${done}. Tes coefficients et matières modifiés sont gardés.`;
}

function DateBox({ date, color }: { date: string; color?: string }) {
  const s = useStyles();
  const { day, month } = pronoteDateParts(date);
  return (
    <View style={s.dateWrap}>
      {color ? <View style={[s.tinyBar, { backgroundColor: color }]} /> : null}
      <View style={s.dateBox}>
        <Text style={s.dateDay}>{day}</Text>
        <Text style={s.dateMonth} numberOfLines={1}>{month}</Text>
      </View>
    </View>
  );
}

export default function Grades() {
  const s = useStyles();
  const C = useTheme();
  const wide = useWide();
  const { grades, coefs, settings, set, notesSyncedAt, lastImport, today } = useStore();

  const [view, setView] = useState<'date' | 'subject' | 'ue'>('date');
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');

  const q = query.trim().toLowerCase();
  const shown = useMemo(
    () => grades.filter((g) => {
      if ((semesterOf(g.code) ?? settings.semester) !== settings.semester) return false;
      if (!q) return true;
      return g.subject.toLowerCase().includes(q) || g.title.toLowerCase().includes(q) || g.code.toLowerCase().includes(q);
    }),
    [grades, settings.semester, q],
  );

  // Moyennes calculées sur toutes les notes du semestre (non filtrées par la recherche).
  const semGrades = useMemo(
    () => grades.filter((g) => (semesterOf(g.code) ?? settings.semester) === settings.semester),
    [grades, settings.semester],
  );
  const gradedAll = useMemo(
    () => subjectAverages(semGrades).map((x) => (x.code ? x : { ...x, average: null })),
    [semGrades],
  );
  const gradedShown = useMemo(
    () => subjectAverages(shown).map((x) => (x.code ? x : { ...x, average: null })),
    [shown],
  );

  const s1 = settings.semester === 1;
  const subjectsAll: SubjectAverage[] = useMemo(
    () => (s1
      ? [
          ...S1.map((x) => {
            const g = gradedAll.find((y) => y.code === x.code);
            return { code: x.code, subject: x.name, grades: g?.grades ?? [], average: g?.average ?? null };
          }),
          ...gradedAll.filter((g) => !S1.some((x) => x.code === g.code)),
        ]
      : gradedAll),
    [s1, gradedAll],
  );

  const subjectsVisible: SubjectAverage[] = useMemo(() => {
    const base = s1
      ? [
          ...S1.map((x) => {
            const g = gradedShown.find((y) => y.code === x.code);
            return { code: x.code, subject: x.name, grades: g?.grades ?? [], average: g?.average ?? null };
          }),
          ...gradedShown.filter((g) => !S1.some((x) => x.code === g.code)),
        ]
      : gradedShown;
    if (!q) return base;
    return base.filter((x) => x.grades.length > 0 || x.subject.toLowerCase().includes(q) || x.code.toLowerCase().includes(q));
  }, [s1, gradedShown, q]);

  const label = (code: string) => (code ? S1.find((x) => x.code === code)?.label ?? code : `${press} sur une note pour choisir sa matière`);
  const hasCoefs = subjectsAll.some((x) => ueCoefs(x.code, coefs).some((c) => c > 0));
  const add = (code: string) => router.push({ pathname: '/note', params: { code } });
  const flipSemester = () => set('settings', (p) => ({ ...p, semester: p.semester === 1 ? 2 : 1 }));

  const gradeRow = (g: Grade, withSubject: boolean) => (
    <Pressable
      key={g.id}
      accessibilityRole="button"
      onPress={() => router.push({ pathname: '/note', params: { id: g.id } })}
      style={s.gradeRow}>
      <DateBox date={g.date} color={withSubject ? (g.code ? subjectColor(g.subject) : C.muted) : undefined} />
      <View style={{ flex: 1, paddingRight: 10, gap: 2 }}>
        {withSubject ? <Text style={s.rowSubject}>{g.subject.toUpperCase()}</Text> : null}
        <Text style={s.rowTitle}>{g.title || 'Évaluation'}</Text>
        <Text style={s.rowMeta}>Coef. {String(g.coef).replace('.', ',')}</Text>
        {g.source === 'intranet' ? (
          <View style={s.intranetTag}>
            <Ionicons name="cloud-done-outline" size={12} color="#FFFFFF" />
            <Text style={s.intranetTagText}>Intranet</Text>
          </View>
        ) : null}
      </View>
      <Text style={s.rowValue}>
        {fmt(g.value)}
        {g.outOf !== 20 ? <Text style={s.rowOutOf}>/{g.outOf}</Text> : null}
      </Text>
    </Pressable>
  );

  const subjectBlock = (x: SubjectAverage) => (
    <View key={x.code} style={s.subjectBlock}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Ajouter une note : ${x.subject}`}
        disabled={!x.code}
        onPress={() => add(x.code)}
        style={s.subjectHead}>
        <View style={[s.subjectBar, { backgroundColor: x.code ? subjectColor(x.subject) : C.muted }]} />
        <View style={{ flex: 1 }}>
          <Text style={s.subjectName}>{x.subject.toUpperCase()}</Text>
          <Text style={s.subjectCode}>{label(x.code)}</Text>
        </View>
        {!x.code ? null : x.average === null ? (
          <Text style={s.addLink}>+ Note</Text>
        ) : (
          <View style={s.avgBadge}>
            <Text style={s.avgBadgeText}>{fmt(x.average)}</Text>
          </View>
        )}
      </Pressable>
      {[...x.grades].sort((a, b) => b.date.localeCompare(a.date)).map((g) => gradeRow(g, false))}
    </View>
  );

  const ueBox = (u: (typeof UE)[number], list: SubjectAverage[]) => (
    <View key={u} style={s.ueCard}>
      <View style={s.ueBanner}>
        <View style={{ flex: 1 }}>
          <Text style={s.ueBannerTitle}>UE {settings.semester}.{u + 1} · {UE_NAMES[u]}</Text>
          <Text style={s.ueBannerSub}>
            {list.filter((x) => x.average !== null).length}/{list.length} matières notées
          </Text>
        </View>
        <Text style={s.ueBannerVal}>{fmt(ueAverage(subjectsAll, coefs, u))}</Text>
      </View>
      {list.map((x) => (
        <Pressable key={x.code} accessibilityRole="button" onPress={() => add(x.code)} style={s.ueRow}>
          <View style={[s.tinyBar, { backgroundColor: subjectColor(x.subject), height: 28 }]} />
          <View style={{ flex: 1, paddingRight: 8 }}>
            <Text style={s.rowTitle}>{x.subject}</Text>
            <Text style={s.rowMeta}>{label(x.code)} · coef. {String(ueCoefs(x.code, coefs)[u]).replace('.', ',')}</Text>
          </View>
          <Text style={s.rowValue}>{fmt(x.average)}</Text>
        </Pressable>
      ))}
    </View>
  );

  const columns = (items: [ReactNode, number][]) => {
    if (!wide) return items.map(([node]) => node);
    const cols: ReactNode[][] = [[], []];
    const size = [0, 0];
    for (const [node, weight] of items) {
      const i = size[0] <= size[1] ? 0 : 1;
      cols[i].push(node);
      size[i] += weight;
    }
    return (
      <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
        {cols.map((c, i) => <View key={i} style={{ flex: 1, gap: 12, minWidth: 0 }}>{c}</View>)}
      </View>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header title="Mes notes" underTabBar />

      <View style={s.topStrip}>
        <PronoteSelector
          label={`Semestre ${settings.semester}`}
          onPrev={flipSemester}
          onNext={flipSemester}
        />
      </View>

      <PronoteTabs
        value={view}
        onChange={setView}
        options={[
          { value: 'date', label: 'Date' },
          { value: 'subject', label: 'Matière' },
          { value: 'ue', label: 'UE' },
        ]}
      />

      {/* Barre d'outils ronde Pronote : recherche, coefficients, import intranet */}
      <View style={s.toolbar}>
        {searchOpen ? (
          <View style={s.searchWrap}>
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Rechercher une matière ou note…"
              placeholderTextColor={C.faint}
              autoFocus
              style={s.searchInput}
            />
            {query ? (
              <Pressable onPress={() => setQuery('')} accessibilityLabel="Effacer la recherche">
                <Ionicons name="close-circle" size={18} color={C.muted} />
              </Pressable>
            ) : null}
          </View>
        ) : <View style={{ flex: 1 }} />}

        <Pressable accessibilityRole="button" accessibilityLabel="Coefficients des UE" onPress={() => router.push('/coefs')} style={s.circleBtn}>
          <Ionicons name="options-outline" size={19} color="#FFFFFF" />
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Récupérer les notes de l’intranet" onPress={() => router.push('/intranet')} style={s.circleBtn}>
          <Ionicons name="cloud-download-outline" size={19} color="#FFFFFF" />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Rechercher"
          onPress={() => {
            if (searchOpen) setQuery('');
            setSearchOpen((v) => !v);
          }}
          style={[s.circleBtn, searchOpen && { backgroundColor: C.header }]}>
          <Ionicons name={searchOpen ? 'close' : 'search'} size={19} color="#FFFFFF" />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={[{ paddingBottom: 96, gap: 10 }, wide && { padding: 16 }, page(1100)]}>
        {/* Bandeau de moyennes style Pronote (inspiré du résumé Carnet) */}
        {subjectsAll.length ? (
          <View style={[s.summaryCard, !wide && { marginHorizontal: 10, marginTop: 8 }]}>
            <View style={s.summaryTop}>
              {(s1
                ? [['Ressources', poleAverage(subjectsAll, false)], ['SAÉ', poleAverage(subjectsAll, true)]] as const
                : [['Moyenne indicative', overall(subjectsAll)]] as const
              ).map(([name, val]) => (
                <View key={name} style={s.summaryCol}>
                  <Text style={s.summaryLabel}>{name}</Text>
                  <Text style={s.summaryVal}>{fmt(val)}</Text>
                </View>
              ))}
            </View>
            {hasCoefs ? (
              <View style={s.summaryUes}>
                {UE.map((u) => (
                  <View key={u} style={s.summaryUeCell}>
                    <Text style={s.summaryUeName}>{s1 ? UE_NAMES[u] : `UE ${u + 1}`}</Text>
                    <Text style={s.summaryUeVal}>{fmt(ueAverage(subjectsAll, coefs, u))}</Text>
                  </View>
                ))}
              </View>
            ) : (
              <Pressable accessibilityRole="button" onPress={() => router.push('/coefs')}>
                <Text style={s.coefHint}>Saisir les coefficients pour calculer les UE →</Text>
              </Pressable>
            )}
          </View>
        ) : null}

        {view === 'date' ? (
          shown.length ? (
            <View style={s.listCard}>
              {[...shown].sort((a, b) => b.date.localeCompare(a.date)).map((g) => gradeRow(g, true))}
            </View>
          ) : (
            <Empty
              icon="stats-chart-outline"
              text={q ? 'Aucune note ne correspond à la recherche.' : `Aucune note ce semestre. ${press} sur + pour en ajouter une.`}
            />
          )
        ) : view === 'subject' ? (
          subjectsVisible.length ? (
            columns(subjectsVisible.map((x) => [subjectBlock(x), 2 + x.grades.length]))
          ) : (
            <Empty icon="stats-chart-outline" text="Aucune matière correspondante." />
          )
        ) : (
          columns(UE.flatMap((u) => {
            const list = subjectsAll.filter((x) => ueCoefs(x.code, coefs)[u] > 0);
            return list.length ? [[ueBox(u, list), 3 + list.length]] : [];
          }))
        )}

        {/* Encart import Intranet */}
        <View style={[s.intranetBox, !wide && { marginHorizontal: 10 }]}>
          <Text style={s.intranetTitle}>Notes de l’intranet</Text>
          <Text style={s.rowMeta}>{intranetStatus(notesSyncedAt, lastImport, grades.some((g) => g.source === 'intranet'), today)}</Text>
          <Button kind="plain" label="Récupérer les notes de l’intranet" onPress={() => router.push('/intranet')} />
        </View>
      </ScrollView>

      <Fab icon="add" label="Ajouter une note" onPress={() => router.push('/note')} />
    </View>
  );
}

const useStyles = makeStyles((C) => ({
  topStrip: {
    backgroundColor: C.tabBg,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.line,
  },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: C.tabBg,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.line,
  },
  searchWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.tealBorder,
    borderRadius: 6,
    paddingHorizontal: 10,
    height: 38,
    gap: 6,
  },
  searchInput: { flex: 1, color: C.text, fontSize: 14.5, paddingVertical: 0 },
  circleBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: C.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },

  summaryCard: {
    backgroundColor: C.pill,
    borderRadius: 10,
    overflow: 'hidden',
  },
  summaryTop: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
  },
  summaryCol: { flex: 1, alignItems: 'center' },
  summaryLabel: { color: C.headerSub, fontSize: 13, fontWeight: '600' },
  summaryVal: { color: '#FFFFFF', fontSize: 22, fontWeight: '800', marginTop: 2 },
  summaryUes: {
    flexDirection: 'row',
    backgroundColor: 'rgba(0,0,0,0.16)',
    paddingVertical: 9,
    paddingHorizontal: 8,
  },
  summaryUeCell: { flex: 1, alignItems: 'center' },
  summaryUeName: { color: C.headerSub, fontSize: 12 },
  summaryUeVal: { color: '#FFFFFF', fontSize: 16, fontWeight: '700', marginTop: 1 },
  coefHint: { color: '#FFFFFF', textAlign: 'center', fontSize: 13, paddingBottom: 12, textDecorationLine: 'underline' },

  listCard: {
    backgroundColor: C.card,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: C.line,
  },
  gradeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
    backgroundColor: C.card,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.line,
  },
  dateWrap: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  tinyBar: { width: 3.5, height: 36, borderRadius: 2 },
  dateBox: {
    width: 42,
    height: 42,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: C.dateBoxBorder,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 2,
  },
  dateDay: { fontSize: 13.5, fontWeight: '700', color: C.text, lineHeight: 15 },
  dateMonth: { fontSize: 11, color: C.muted, lineHeight: 13 },
  rowSubject: { fontSize: 14.5, fontWeight: '700', color: C.text, letterSpacing: 0.2 },
  rowTitle: { fontSize: 14.5, color: C.text },
  rowMeta: { fontSize: 12.5, color: C.muted },
  rowValue: { fontSize: 16.5, fontWeight: '700', color: C.text },
  rowOutOf: { fontSize: 13.5, fontWeight: '500', color: C.muted },
  intranetTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    backgroundColor: C.pill,
    borderRadius: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    marginTop: 4,
  },
  intranetTagText: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '600' },

  subjectBlock: { backgroundColor: C.card, marginBottom: 4 },
  subjectHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 13,
    backgroundColor: C.soft,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.line,
  },
  subjectBar: { width: 4, height: 24, borderRadius: 2 },
  subjectName: { fontSize: 15, fontWeight: '700', color: C.text },
  subjectCode: { fontSize: 12, color: C.muted, marginTop: 1 },
  addLink: { color: C.green, fontWeight: '700', fontSize: 13.5 },
  avgBadge: { backgroundColor: C.pill, borderRadius: 4, paddingHorizontal: 10, paddingVertical: 5, minWidth: 58, alignItems: 'center' },
  avgBadgeText: { color: '#FFFFFF', fontSize: 14.5, fontWeight: '700' },

  ueCard: {
    backgroundColor: C.card,
    borderRadius: 8,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.line,
  },
  ueBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.pill,
    paddingHorizontal: 15,
    paddingVertical: 12,
  },
  ueBannerTitle: { color: '#FFFFFF', fontSize: 15.5, fontWeight: '700' },
  ueBannerSub: { color: C.headerSub, fontSize: 12.5, marginTop: 2 },
  ueBannerVal: { color: '#FFFFFF', fontSize: 22, fontWeight: '800' },
  ueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: C.line,
  },

  intranetBox: {
    backgroundColor: C.card,
    borderRadius: 8,
    padding: 14,
    gap: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.line,
    marginTop: 4,
  },
  intranetTitle: { fontSize: 15.5, fontWeight: '700', color: C.text },
}));
