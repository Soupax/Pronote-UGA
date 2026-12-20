import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { FormScreen } from '@/components/form-screen';
import { Empty, type IconName } from '@/components/ui';
import { courseContents, courseGrades, type GradeItem, type Module, type Section } from '@/lib/moodle';
import { openMoodleFile } from '@/lib/open-file';
import { useStore } from '@/store';
import { makeStyles, subjectColor, useTheme } from '@/theme';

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

  /** Pilule document vert Pronote (fidèle à l'onglet Ressources de l'app officielle). */
  const pill = (key: string, icon: IconName, label: string, onPress?: () => void) => (
    <Pressable
      key={key}
      accessibilityRole="button"
      disabled={!onPress}
      onPress={onPress}
      style={[s.resPill, !onPress && s.resPillDisabled]}>
      {opening === key
        ? <ActivityIndicator size="small" color="#FFFFFF" />
        : <Ionicons name={icon} size={17} color={onPress ? '#FFFFFF' : C.muted} />}
      <Text style={[s.resPillText, !onPress && { color: C.muted }]} numberOfLines={2}>{label}</Text>
    </Pressable>
  );

  const moduleRows = (m: Module) => {
    const files = (m.contents ?? []).filter((c) => c.type === 'file' && c.fileurl);
    const key = String(m.id);
    if (m.modname === 'resource' && files.length === 1)
      return pill(key, ICONS.resource, m.name, () => run(key, () => openMoodleFile(moodleToken, files[0])));
    if ((m.modname === 'resource' || m.modname === 'folder') && files.length)
      return (
        <View key={key} style={{ gap: 8 }}>
          <Text style={s.folder}>{m.name}</Text>
          {files.map((f, i) => pill(`${key}-${i}`, ICONS.resource, f.filename, () => run(`${key}-${i}`, () => openMoodleFile(moodleToken, f))))}
        </View>
      );
    const link = m.modname === 'url' ? m.contents?.[0]?.fileurl ?? m.url : m.url;
    return pill(key, ICONS[m.modname] ?? 'ellipse-outline', m.name, link ? () => run(key, () => openLink(link)) : undefined);
  };

  const shown = sections
    ?.map((x) => ({ ...x, modules: x.modules.filter((m) => m.uservisible !== false && m.modname !== 'label') }))
    .filter((x) => x.modules.length);

  const color = subjectColor(course?.fullname ?? 'Cours');

  return (
    <FormScreen title={course?.fullname ?? 'Cours'} error={error}>
      {grades.length ? (
        <View style={s.section}>
          <View style={s.secHead}>
            <View style={[s.secBar, { backgroundColor: color }]} />
            <Text style={s.secTitle}>NOTES MOODLE</Text>
          </View>
          {grades.map((g) => (
            <View key={g.id} style={s.gradeRow}>
              <Text style={s.gradeName}>{g.itemname}</Text>
              <View style={s.gradePill}>
                <Text style={s.gradeVal}>{g.gradeformatted}{g.grademax ? ` / ${g.grademax}` : ''}</Text>
              </View>
            </View>
          ))}
        </View>
      ) : null}

      {!shown && !error ? <ActivityIndicator size="large" color={C.green} /> : null}
      {shown?.length === 0 ? <Empty icon="folder-open-outline" text="Ce cours est vide" /> : null}
      {shown?.map((x) => (
        <View key={x.id} style={s.section}>
          <View style={s.secHead}>
            <View style={[s.secBar, { backgroundColor: color }]} />
            <Text style={s.secTitle}>{x.name.toUpperCase()}</Text>
          </View>
          <View style={s.pillList}>{x.modules.map(moduleRows)}</View>
        </View>
      ))}
    </FormScreen>
  );
}

const useStyles = makeStyles((C) => ({
  section: {
    backgroundColor: C.card,
    borderRadius: 8,
    padding: 14,
    gap: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.line,
  },
  secHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  secBar: { width: 4, minHeight: 20, alignSelf: 'stretch', borderRadius: 2 },
  secTitle: { flex: 1, fontSize: 14.5, fontWeight: '700', color: C.text },
  pillList: { gap: 8 },
  resPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    backgroundColor: C.pill,
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 10,
    alignSelf: 'flex-start',
    maxWidth: '100%',
  },
  resPillDisabled: { backgroundColor: C.soft, borderWidth: 1, borderColor: C.line },
  resPillText: { color: C.pillText, fontSize: 14, fontWeight: '600', flexShrink: 1 },
  folder: { fontSize: 13.5, fontWeight: '700', color: C.muted, marginTop: 4 },
  gradeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: C.line,
  },
  gradeName: { flex: 1, fontSize: 14.5, color: C.text },
  gradePill: { backgroundColor: C.pill, borderRadius: 4, paddingHorizontal: 10, paddingVertical: 5 },
  gradeVal: { color: C.pillText, fontSize: 14, fontWeight: '700' },
}));
