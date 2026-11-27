import { router } from 'expo-router';
import { useState } from 'react';
import { SectionList, Text, View } from 'react-native';

import { Empty, Header, HomeworkRow, IconBtn, Segments } from '@/components/ui';
import { addDays, longDay } from '@/lib/dates';
import { press } from '@/lib/desktop';
import { page } from '@/lib/layout';
import type { Homework } from '@/lib/types';
import { useStore } from '@/store';
import { makeStyles, useTheme } from '@/theme';

export default function HomeworkScreen() {
  const s = useStyles();
  const C = useTheme();
  const { homework, today, set } = useStore();
  const [view, setView] = useState<'next' | 'late' | 'past'>('next');
  const list = homework
    .filter((h) => view === 'next' ? h.due >= today : view === 'late' ? h.due < today && !h.done : h.due < today && h.done)
    .sort((a, b) => a.due.localeCompare(b.due));
  const map = new Map<string, Homework[]>();
  for (const h of list) map.set(h.due, [...(map.get(h.due) ?? []), h]);
  const sections = [...map].map(([due, data]) => ({ due, data }));
  if (view === 'past') sections.reverse();
  const late = homework.filter((h) => h.due < today && !h.done).length;

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header title="Travail à faire" right={<IconBtn name="add" label="Ajouter un devoir" onPress={() => router.push('/devoir')} />} />
      <View style={[{ padding: 12 }, page()]}>
        <Segments value={view} onChange={setView} options={[
          { value: 'next', label: 'À venir' },
          { value: 'late', label: late ? `En retard (${late})` : 'En retard' },
          { value: 'past', label: 'Terminés' },
        ]} />
      </View>
      <SectionList
        sections={sections}
        keyExtractor={(h) => h.id}
        contentContainerStyle={page()}
        stickySectionHeadersEnabled
        ListEmptyComponent={<Empty text={view === 'next' ? `Rien à faire. ${press} sur + pour ajouter un devoir.` : 'Rien ici'} />}
        renderSectionHeader={({ section }) => (
          <Text style={s.head}>
            Pour {section.due === today ? "aujourd'hui" : section.due === addDays(today, 1) ? 'demain' : longDay(section.due)}
          </Text>
        )}
        renderItem={({ item }) => (
          <HomeworkRow
            item={item}
            onToggle={() => set('homework', (l) => l.map((x) => x.id === item.id ? { ...x, done: !x.done } : x))}
            onPress={item.source === 'perso' ? () => router.push({ pathname: '/devoir', params: { id: item.id } }) : undefined}
          />
        )}
      />
    </View>
  );
}

const useStyles = makeStyles((C) => ({
  head: { backgroundColor: C.greenSoft, color: C.greenDark, fontWeight: '700', fontSize: 14, paddingHorizontal: 14, paddingVertical: 8 },
}));
