import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, SectionList, StyleSheet, Text, View } from 'react-native';

import { Empty, Fab, Header, HomeworkRow, PronoteSelector, PronoteTabs } from '@/components/ui';
import { addDays, DAYS, fromKey, mondayOf, MONTHS, pronoteWeekRange } from '@/lib/dates';
import { press } from '@/lib/desktop';
import { page } from '@/lib/layout';
import type { Homework } from '@/lib/types';
import { useStore } from '@/store';
import { makeStyles, useTheme } from '@/theme';

function dueTitle(due: string, today: string): { prefix: string; bold: string } {
  if (due === today) return { prefix: 'Pour ', bold: 'aujourd’hui' };
  if (due === addDays(today, 1)) return { prefix: 'Pour ', bold: 'demain' };
  if (due === addDays(today, -1)) return { prefix: 'Pour ', bold: 'hier' };
  const d = fromKey(due);
  return {
    prefix: 'Pour ',
    bold: `${DAYS[d.getDay()]} ${String(d.getDate()).padStart(2, '0')} ${MONTHS[d.getMonth()]}`,
  };
}

export default function HomeworkScreen() {
  const s = useStyles();
  const C = useTheme();
  const { homework, courses, today, syncErrors, set } = useStore();

  const [tab, setTab] = useState<'upcoming' | 'weekly'>('upcoming');
  const [weekStart, setWeekStart] = useState(() => mondayOf(today));
  const [subjectFilter, setSubjectFilter] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [showTodo, setShowTodo] = useState(true);
  const [showDone, setShowDone] = useState(true);

  const subjects = useMemo(() => {
    const names = new Set(homework.map((h) => h.subject).filter(Boolean));
    return [...names].sort((a, b) => a.localeCompare(b, 'fr'));
  }, [homework]);

  const weekEnd = addDays(weekStart, 6);

  const sections = useMemo(() => {
    const filtered = homework.filter((h) => {
      if (subjectFilter && h.subject !== subjectFilter) return false;
      if (!showTodo && !h.done) return false;
      if (!showDone && h.done) return false;
      if (tab === 'weekly') return h.due >= weekStart && h.due <= weekEnd;
      // En mode « À venir » : tous les devoirs non faits (y compris en retard) + faits à partir d'aujourd'hui.
      return !h.done || h.due >= today;
    }).sort((a, b) => a.due.localeCompare(b.due));

    const map = new Map<string, Homework[]>();
    for (const h of filtered) map.set(h.due, [...(map.get(h.due) ?? []), h]);
    return [...map].map(([due, data]) => ({ due, data }));
  }, [homework, subjectFilter, showTodo, showDone, tab, weekStart, weekEnd, today]);

  const toggleTodo = () => {
    if (showTodo && !showDone) setShowDone(true);
    setShowTodo((v) => !v);
  };
  const toggleDone = () => {
    if (showDone && !showTodo) setShowTodo(true);
    setShowDone((v) => !v);
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header title="Travail à faire" underTabBar />
      <PronoteTabs
        value={tab}
        onChange={setTab}
        options={[
          { value: 'upcoming', label: 'À venir' },
          { value: 'weekly', label: 'Hebdomadaire' },
        ]}
      />

      <View style={s.controls}>
        {tab === 'weekly' ? (
          <PronoteSelector
            label={pronoteWeekRange(weekStart, addDays(weekStart, 4))}
            onPrev={() => setWeekStart((w) => addDays(w, -7))}
            onNext={() => setWeekStart((w) => addDays(w, 7))}
          />
        ) : null}

        <PronoteSelector
          dropdown
          label={subjectFilter || 'Toutes les matières'}
          onPress={() => setPickerOpen(true)}
        />

        <View style={s.chipsRow}>
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: showTodo }}
            onPress={toggleTodo}
            style={[s.chip, showTodo && s.chipOn]}>
            <Ionicons name="time-outline" size={15} color={showTodo ? C.chipOnText : C.muted} />
            <Text style={[s.chipText, showTodo && s.chipTextOn]}>À faire</Text>
          </Pressable>
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: showDone }}
            onPress={toggleDone}
            style={[s.chip, showDone && s.chipOn]}>
            <Ionicons name="checkmark" size={15} color={showDone ? C.chipOnText : C.muted} />
            <Text style={[s.chipText, showDone && s.chipTextOn]}>Fait</Text>
          </Pressable>
        </View>
      </View>

      <SectionList
        sections={sections}
        keyExtractor={(h) => h.id}
        contentContainerStyle={[{ paddingBottom: 92 }, page(960)]}
        stickySectionHeadersEnabled={false}
        ListHeaderComponent={syncErrors.moodle ? <Text style={s.error}>{syncErrors.moodle}</Text> : undefined}
        ListEmptyComponent={
          <Empty
            icon="book-outline"
            text={tab === 'upcoming'
              ? `Aucun travail à faire. ${press} sur + pour ajouter un devoir.`
              : 'Aucun devoir prévu sur cette semaine.'}
          />
        }
        renderSectionHeader={({ section }) => {
          const { prefix, bold } = dueTitle(section.due, today);
          return (
            <View style={s.sectionHead}>
              <Text style={s.sectionHeadText}>
                {prefix}<Text style={{ fontWeight: '700' }}>{bold}</Text>
              </Text>
            </View>
          );
        }}
        renderItem={({ item }) => {
          const moodleCourse = item.source === 'moodle'
            ? courses.find((c) => c.fullname.toLowerCase().includes(item.subject.toLowerCase()))
            : undefined;
          const onPress = item.source === 'perso'
            ? () => router.push({ pathname: '/devoir', params: { id: item.id } })
            : moodleCourse
            ? () => router.push({ pathname: '/cours/[id]', params: { id: moodleCourse.id } })
            : undefined;
          const actionLabel = item.source === 'perso' ? 'Modifier' : moodleCourse ? 'Voir le cours' : undefined;
          return (
            <View style={{ backgroundColor: C.card }}>
              <HomeworkRow
                item={item}
                actionLabel={actionLabel}
                onToggle={() => set('homework', (l) => l.map((x) => (x.id === item.id ? { ...x, done: !x.done } : x)))}
                onPress={onPress}
              />
            </View>
          );
        }}
      />

      <Fab icon="add" label="Ajouter un devoir" onPress={() => router.push('/devoir')} />

      {/* Sélecteur de matière */}
      <Modal visible={pickerOpen} transparent animationType="fade" onRequestClose={() => setPickerOpen(false)}>
        <Pressable style={s.modalBackdrop} onPress={() => setPickerOpen(false)}>
          <Pressable style={s.modalSheet} onPress={() => {}}>
            <Text style={s.modalTitle}>Filtrer par matière</Text>
            <ScrollView style={{ maxHeight: 360 }}>
              {['', ...subjects].map((name) => {
                const selected = subjectFilter === name;
                return (
                  <Pressable
                    key={name || '__all__'}
                    onPress={() => {
                      setSubjectFilter(name);
                      setPickerOpen(false);
                    }}
                    style={[s.modalRow, selected && { backgroundColor: C.tabActiveBg }]}>
                    <Text style={[s.modalRowText, selected && { color: C.green, fontWeight: '700' }]}>
                      {name || 'Toutes les matières'}
                    </Text>
                    {selected ? <Ionicons name="checkmark" size={18} color={C.green} /> : null}
                  </Pressable>
                );
              })}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const useStyles = makeStyles((C) => ({
  controls: {
    backgroundColor: C.tabBg,
    paddingHorizontal: 10,
    paddingTop: 10,
    paddingBottom: 10,
    gap: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.line,
  },
  chipsRow: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 2 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: C.tealBorder,
    backgroundColor: C.soft,
  },
  chipOn: { backgroundColor: C.chipOnBg, borderColor: C.chipOnBg },
  chipText: { fontSize: 13.5, fontWeight: '600', color: C.muted },
  chipTextOn: { color: C.chipOnText },

  sectionHead: {
    backgroundColor: C.card,
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 8,
    borderBottomWidth: 1.2,
    borderBottomColor: C.text,
    marginHorizontal: 0,
  },
  sectionHeadText: { fontSize: 18, color: C.text },
  error: { color: C.red, backgroundColor: C.redSoft, paddingHorizontal: 16, paddingVertical: 10 },

  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', padding: 20 },
  modalSheet: { backgroundColor: C.card, borderRadius: 10, overflow: 'hidden', borderWidth: 1, borderColor: C.tealBorder },
  modalTitle: { fontSize: 16, fontWeight: '700', color: C.text, padding: 14, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.line },
  modalRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 13, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.line },
  modalRowText: { fontSize: 15, color: C.text },
}));
