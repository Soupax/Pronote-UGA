import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { Button, Empty, Header } from '@/components/ui';
import { useStore } from '@/store';
import { makeStyles, subjectColor, useTheme } from '@/theme';

export default function Courses() {
  const s = useStyles();
  const C = useTheme();
  const { courses, moodleToken, syncing, syncError, refresh } = useStore();
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header title="Cours Moodle" />
      {!moodleToken ? (
        <View style={{ padding: 16, gap: 8 }}>
          <Empty text="Connecte-toi à Moodle pour voir tes cours, fichiers et devoirs à rendre." />
          <Button label="Se connecter à Moodle" onPress={() => router.push('/moodle')} />
        </View>
      ) : (
        <FlatList
          data={courses}
          keyExtractor={(c) => String(c.id)}
          refreshControl={<RefreshControl refreshing={syncing} onRefresh={refresh} colors={[C.green]} tintColor={C.green} />}
          ListHeaderComponent={syncError ? <Text style={{ color: C.red, padding: 12 }}>{syncError}</Text> : undefined}
          ListEmptyComponent={<Empty text={syncing ? 'Chargement…' : 'Aucun cours'} />}
          renderItem={({ item }) => (
            <Pressable accessibilityRole="button" style={[s.row, { borderLeftColor: subjectColor(item.fullname) }]}
              onPress={() => router.push({ pathname: '/cours/[id]', params: { id: item.id } })}>
              <Text style={s.name}>{item.fullname}</Text>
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
  name: { flex: 1, fontSize: 15, fontWeight: '600', color: C.text },
}));
