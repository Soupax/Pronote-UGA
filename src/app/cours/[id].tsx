import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { FormScreen } from '@/components/form-screen';
import { Card, Empty, type IconName } from '@/components/ui';
import { courseContents, courseGrades, type GradeItem, type Module, type Section } from '@/lib/moodle';
import { openMoodleFile } from '@/lib/open-file';
import { useStore } from '@/store';
import { makeStyles, useTheme } from '@/theme';

const ICONS: Record<string, IconName> = {
  resource: 'document-text-outline', folder: 'folder-outline', url: 'link-outline',
  assign: 'create-outline', quiz: 'help-circle-outline', forum: 'chatbubbles-outline',
};

const openLink = (url: string) => {
  if (!/^https?:\/\//.test(url)) throw new Error('Lien non pris en charge.');
  return WebBrowser.openBrowserAsync(url);
};

export default function CourseScreen() {
  const s = useStyles();
  const C = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { courses, moodleToken, moodleUser } = useStore();
  const course = courses.find((c) => c.id === Number(id));
  const [sections, setSections] = useState<Section[] | null>(null);
  const [grades, setGrades] = useState<GradeItem[]>([]);
  const [error, setError] = useState('');
  const [opening, setOpening] = useState('');

  useEffect(() => {
    let live = true;
    if (!moodleToken) return;
    courseContents(moodleToken, Number(id)).then(
      (r) => live && setSections(r),
      (e) => live && setError(`Moodle : ${e.message}`),
    );
    // Certains cours masquent le carnet de notes : ce n'est pas bloquant.
    courseGrades(moodleToken, Number(id), moodleUser).then((r) => live && setGrades(r), () => {});
    return () => {
      live = false;
    };
  }, [id, moodleToken, moodleUser]);

  const run = async (key: string, fn: () => Promise<unknown>) => {
    if (opening) return;
    setOpening(key);
    setError('');
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Ouverture impossible.');
    }
    setOpening('');
  };

  const row = (key: string, icon: IconName, label: string, onPress?: () => void) => (
    <Pressable key={key} accessibilityRole="button" disabled={!onPress} onPress={onPress} style={s.row}>
      {opening === key ? <ActivityIndicator size="small" color={C.green} /> : <Ionicons name={icon} size={20} color={onPress ? C.green : C.muted} />}
      <Text style={[s.text, !onPress && { color: C.muted }]}>{label}</Text>
    </Pressable>
  );

  const moduleRows = (m: Module) => {
    const files = (m.contents ?? []).filter((c) => c.type === 'file' && c.fileurl);
    const key = String(m.id);
    if (m.modname === 'resource' && files.length === 1)
      return row(key, ICONS.resource, m.name, () => run(key, () => openMoodleFile(moodleToken, files[0])));
    if ((m.modname === 'resource' || m.modname === 'folder') && files.length)
      return (
        <View key={key}>
          <Text style={s.folder}>{m.name}</Text>
          {files.map((f, i) => row(`${key}-${i}`, ICONS.resource, f.filename, () => run(`${key}-${i}`, () => openMoodleFile(moodleToken, f))))}
        </View>
      );
    const link = m.modname === 'url' ? m.contents?.[0]?.fileurl ?? m.url : m.url;
    return row(key, ICONS[m.modname] ?? 'ellipse-outline', m.name, link ? () => run(key, () => openLink(link)) : undefined);
  };

  const shown = sections
    ?.map((x) => ({ ...x, modules: x.modules.filter((m) => m.uservisible !== false && m.modname !== 'label') }))
    .filter((x) => x.modules.length);

  return (
    <FormScreen title={course?.fullname ?? 'Cours'} error={error}>
      {grades.length ? (
        <Card title="Notes Moodle" icon="stats-chart-outline">
          {grades.map((g) => (
            <View key={g.id} style={s.row}>
              <Text style={s.text}>{g.itemname}</Text>
              <Text style={s.grade}>{g.gradeformatted}{g.grademax ? ` / ${g.grademax}` : ''}</Text>
            </View>
          ))}
        </Card>
      ) : null}
      {!shown && !error ? <ActivityIndicator size="large" color={C.green} /> : null}
      {shown?.length === 0 ? <Empty text="Ce cours est vide" /> : null}
      {shown?.map((x) => <Card key={x.id} title={x.name} icon="list-outline">{x.modules.map(moduleRows)}</Card>)}
    </FormScreen>
  );
}

const useStyles = makeStyles((C) => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: 11, minHeight: 46, paddingHorizontal: 13, paddingVertical: 9, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.line },
  text: { flex: 1, fontSize: 15, color: C.text },
  folder: { fontSize: 13, fontWeight: '700', color: C.muted, paddingHorizontal: 13, paddingTop: 11 },
  grade: { fontSize: 15, fontWeight: '700', color: C.text },
}));
