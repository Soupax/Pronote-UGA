import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button, Empty, Header, PronoteSelector, RefreshBtn } from '@/components/ui';
import { page, useContentWidth, useWide } from '@/lib/layout';
import { useStore } from '@/store';
import { makeStyles, subjectColor, useTheme } from '@/theme';

export default function Courses() {
  const s = useStyles();
  const C = useTheme();
  const wide = useWide();
  const width = useContentWidth();
  const { courses, moodleToken, syncing, syncErrors, refresh } = useStore();

  const [filterId, setFilterId] = useState<number | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [query, setQuery] = useState('');

  const q = query.trim().toLowerCase();
  const visible = useMemo(() => {
    return courses.filter((c) => {
      if (filterId !== null && c.id !== filterId) return false;
      if (!q) return true;
      return c.fullname.toLowerCase().includes(q) || c.shortname.toLowerCase().includes(q);
    });
  }, [courses, filterId, q]);

  const selectedName = filterId === null
    ? 'Toutes les matières'
    : courses.find((c) => c.id === filterId)?.fullname ?? 'Toutes les matières';

  const cols = wide ? (width >= 1150 ? 3 : 2) : 1;

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header
        title="Contenus et ressources"
        underTabBar={Boolean(moodleToken)}
        right={moodleToken ? <RefreshBtn busy={syncing} onPress={() => void refresh()} /> : undefined}
      />

      {!moodleToken ? (
        <View style={[{ flex: 1, justifyContent: 'center', padding: 20, gap: 12 }, page(520)]}>
          <Empty
            icon="folder-open-outline"
            text="Connecte-toi à Moodle pour consulter tes cours, supports PDF, liens et devoirs à rendre."
          />
          <Button label="Se connecter à Moodle" onPress={() => router.push('/moodle')} />
        </View>
      ) : (
        <>
          <View style={s.controls}>
            <PronoteSelector dropdown label={selectedName} onPress={() => setPickerOpen(true)} />
            <View style={s.searchBox}>
              <Ionicons name="search" size={17} color={C.muted} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Filtrer les cours Moodle…"
                placeholderTextColor={C.faint}
                style={s.searchInput}
              />
              {query ? (
                <Pressable onPress={() => setQuery('')} accessibilityLabel="Effacer la recherche">
                  <Ionicons name="close-circle" size={18} color={C.muted} />
                </Pressable>
              ) : null}
            </View>
          </View>

          <FlatList
            key={cols}
            data={visible}
            numColumns={cols}
            keyExtractor={(c) => String(c.id)}
            contentContainerStyle={[
              { paddingBottom: 40 },
              wide ? [{ padding: 18, gap: 12 }, page(1240)] : page(960),
            ]}
            columnWrapperStyle={cols > 1 ? { gap: 12 } : undefined}
            refreshControl={<RefreshControl refreshing={syncing} onRefresh={refresh} colors={[C.green]} tintColor={C.green} />}
            ListHeaderComponent={syncErrors.moodle ? <Text style={s.error}>{syncErrors.moodle}</Text> : undefined}
            ListEmptyComponent={
              <Empty
                icon="folder-open-outline"
                text={syncing ? 'Chargement…' : q ? 'Aucun cours ne correspond à cette recherche.' : 'Aucun cours Moodle disponible'}
              />
            }
            renderItem={({ item }) => {
              const color = subjectColor(item.fullname);
              return (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => router.push({ pathname: '/cours/[id]', params: { id: item.id } })}
                  style={[s.resBlock, wide && [s.tile, { maxWidth: `${100 / cols}%` }]]}>
                  <View style={s.resHead}>
                    <View style={[s.resBar, { backgroundColor: color }]} />
                    <Text style={s.resTitle} numberOfLines={wide ? 2 : undefined}>{item.fullname.toUpperCase()}</Text>
                  </View>
                  <View style={s.resPill}>
                    <Ionicons name="document-text-outline" size={16} color="#FFFFFF" />
                    <Text style={s.resPillText} numberOfLines={1}>Ouvrir les ressources</Text>
                    <Ionicons name="chevron-forward" size={16} color={C.headerSub} />
                  </View>
                </Pressable>
              );
            }}
          />

          <Modal visible={pickerOpen} transparent animationType="fade" onRequestClose={() => setPickerOpen(false)}>
            <Pressable style={s.modalBackdrop} onPress={() => setPickerOpen(false)}>
              <Pressable style={s.modalSheet} onPress={() => {}}>
                <Text style={s.modalTitle}>Choisir une matière</Text>
                <ScrollView style={{ maxHeight: 380 }}>
                  <Pressable
                    onPress={() => { setFilterId(null); setPickerOpen(false); }}
                    style={[s.modalRow, filterId === null && { backgroundColor: C.tabActiveBg }]}>
                    <Text style={[s.modalRowText, filterId === null && { color: C.green, fontWeight: '700' }]}>
                      Toutes les matières
                    </Text>
                    {filterId === null ? <Ionicons name="checkmark" size={18} color={C.green} /> : null}
                  </Pressable>
                  {courses.map((c) => {
                    const selected = filterId === c.id;
                    return (
                      <Pressable
                        key={c.id}
                        onPress={() => { setFilterId(c.id); setPickerOpen(false); }}
                        style={[s.modalRow, selected && { backgroundColor: C.tabActiveBg }]}>
                        <Text style={[s.modalRowText, selected && { color: C.green, fontWeight: '700' }]} numberOfLines={2}>
                          {c.fullname}
                        </Text>
                        {selected ? <Ionicons name="checkmark" size={18} color={C.green} /> : null}
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </Pressable>
            </Pressable>
          </Modal>
        </>
      )}
    </View>
  );
}

const useStyles = makeStyles((C) => ({
  controls: {
    backgroundColor: C.tabBg,
    paddingHorizontal: 10,
    paddingVertical: 10,
    gap: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.line,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.tealBorder,
    borderRadius: 6,
    paddingHorizontal: 10,
    height: 40,
  },
  searchInput: { flex: 1, color: C.text, fontSize: 14.5, paddingVertical: 0 },
  error: { color: C.red, backgroundColor: C.redSoft, padding: 12 },
  resBlock: {
    backgroundColor: C.card,
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.tealBorder,
  },
  tile: {
    flex: 1,
    justifyContent: 'space-between',
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.line,
  },
  resHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  resBar: { width: 4, minHeight: 22, alignSelf: 'stretch', borderRadius: 2 },
  resTitle: { flex: 1, fontSize: 14.5, fontWeight: '700', color: C.text },
  resPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    alignSelf: 'flex-start',
    backgroundColor: C.pill,
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    maxWidth: '100%',
  },
  resPillText: { color: C.pillText, fontSize: 13.5, fontWeight: '600', flexShrink: 1 },

  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', padding: 20 },
  modalSheet: { backgroundColor: C.card, borderRadius: 10, overflow: 'hidden', borderWidth: 1, borderColor: C.tealBorder },
  modalTitle: { fontSize: 16, fontWeight: '700', color: C.text, padding: 14, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.line },
  modalRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 13, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.line, gap: 10 },
  modalRowText: { flex: 1, fontSize: 14.5, color: C.text },
}));
