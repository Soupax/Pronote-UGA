import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { Button, Empty, Header, RefreshBtn } from '@/components/ui';
import { page, useContentWidth, useWide } from '@/lib/layout';
import { useStore } from '@/store';
import { makeStyles, subjectColor, useTheme } from '@/theme';

export default function Courses() {
  const s = useStyles();
  const C = useTheme();
  const wide = useWide();
  const width = useContentWidth();
  const { courses, moodleToken, syncing, syncError, refresh } = useStore();
  // Ordinateur : cours en grille.
  const cols = wide ? (width >= 1150 ? 3 : 2) : 1;
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header title="Cours Moodle" right={moodleToken ? <RefreshBtn busy={syncing} onPress={() => void refresh()} /> : undefined} />
      {!moodleToken ? (
        <View style={[{ padding: 16, gap: 8 }, page(560)]}>
          <Empty text="Connecte-toi à Moodle pour voir tes cours, fichiers et devoirs à rendre." />
          <Button label="Se connecter à Moodle" onPress={() => router.push('/moodle')} />
        </View>
      ) : (
        <FlatList
          key={cols}
          data={courses}
          numColumns={cols}
          keyExtractor={(c) => String(c.id)}
          contentContainerStyle={wide ? [{ padding: 18, gap: 12 }, page(1240)] : undefined}
          columnWrapperStyle={cols > 1 ? { gap: 12 } : undefined}
          refreshControl={<RefreshControl refreshing={syncing} onRefresh={refresh} colors={[C.green]} tintColor={C.green} />}
          ListHeaderComponent={syncError ? <Text style={{ color: C.red, padding: 12 }}>{syncError}</Text> : undefined}
          ListEmptyComponent={<Empty text={syncing ? 'Chargement…' : 'Aucun cours'} />}
          renderItem={({ item }) => (
            <Pressable accessibilityRole="button" style={[s.row, wide && [s.tile, { maxWidth: `${100 / cols}%` }], { borderLeftColor: subjectColor(item.fullname) }]}
              onPress={() => router.push({ pathname: '/cours/[id]', params: { id: item.id } })}>
              <Text style={s.name} numberOfLines={wide ? 3 : undefined}>{item.fullname}</Text>
              <Ionicons name="chevron-forward" size={18} color={C.muted} />
            </Pressable>
          )}
        />
      )}
    </View>
  );
}

const useStyles = makeStyles((C) => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 14, borderLeftWidth: 5, backgroundColor: C.card, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.line },
  tile: { flex: 1, minHeight: 76, borderRadius: 10, borderWidth: StyleSheet.hairlineWidth, borderColor: C.line, borderLeftWidth: 5 },
  name: { flex: 1, fontSize: 15, fontWeight: '600', color: C.text },
}));
