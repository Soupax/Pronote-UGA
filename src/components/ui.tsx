import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps, ReactNode } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Switch, Text, TextInput, View, type TextInputProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Homework, Lesson } from '@/lib/types';
import { time } from '@/lib/dates';
import { makeStyles, subjectColor, useTheme } from '@/theme';

export type IconName = ComponentProps<typeof Ionicons>['name'];

export function Header({ title, subtitle, left, right }: {
  title: string; subtitle?: string; left?: ReactNode; right?: ReactNode;
}) {
  const s = useStyles();
  const { top } = useSafeAreaInsets();
  return (
    <View style={[s.header, { paddingTop: top, height: top + 64 }]}>
      {left}
      <View style={{ flex: 1 }}>
        <Text style={s.headerTitle} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>{title}</Text>
        {subtitle ? <Text style={s.headerSub} numberOfLines={1}>{subtitle}</Text> : null}
      </View>
      {right}
    </View>
  );
}

export function IconBtn({ name, label, onPress, color = '#fff' }: {
  name: IconName; label: string; onPress: () => void; color?: string;
}) {
  const s = useStyles();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={s.iconBtn}>
      <Ionicons name={name} size={23} color={color} />
    </Pressable>
  );
}

/** Bouton « Actualiser » : sur ordinateur, on ne tire pas la page vers le bas. Absent sur le téléphone. */
export function RefreshBtn({ busy, onPress, color = '#fff' }: { busy: boolean; onPress: () => void; color?: string }) {
  const s = useStyles();
  if (Platform.OS !== 'web') return null;
  return busy
    ? <View style={s.iconBtn} accessibilityLabel="Actualisation en cours"><ActivityIndicator color={color} /></View>
    : <IconBtn name="refresh" label="Actualiser" onPress={onPress} color={color} />;
}

/**
 * Interrupteur. Sur ordinateur, la couleur de la piste éteinte doit être donnée (sinon elle est invisible),
 * et le curseur reste blanc pour se voir sur le vert. Sur Android, rien ne change.
 */
export function Toggle({ label, value, onChange, disabled }: {
  label: string; value: boolean; onChange: (value: boolean) => void; disabled?: boolean;
}) {
  const C = useTheme();
  const web = Platform.OS === 'web';
  // activeThumbColor n'existe que sur le web : passé à part pour les types de React Native.
  const thumb = web ? { thumbColor: '#FFFFFF', activeThumbColor: '#FFFFFF' } : null;
  return (
    <Switch accessibilityLabel={label} value={value} onValueChange={onChange} disabled={disabled}
      trackColor={{ true: C.green, false: web ? C.faint : undefined }} {...thumb} />
  );
}

export function Card({ title, icon, onPress, children }: {
  title: string; icon: IconName; onPress?: () => void; children: ReactNode;
}) {
  const s = useStyles();
  const C = useTheme();
  return (
    <View style={s.card}>
      <Pressable style={s.cardHead} onPress={onPress} disabled={!onPress} accessibilityRole={onPress ? 'button' : undefined}>
        <Ionicons name={icon} size={19} color={C.green} />
        <Text style={s.cardTitle}>{title}</Text>
        {onPress ? <Ionicons name="chevron-forward" size={18} color={C.muted} /> : null}
      </Pressable>
      {children}
    </View>
  );
}

export function Empty({ text }: { text: string }) {
  const s = useStyles();
  return <Text style={s.empty}>{text}</Text>;
}

export function LessonRow({ lesson: l, now }: { lesson: Lesson; now: number }) {
  const s = useStyles();
  const C = useTheme();
  const current = now >= l.start && now < l.end;
  const color = subjectColor(l.subject);
  // Hauteur proche de la durée réelle, bornée pour rester lisible.
  const minHeight = Math.min(150, Math.max(74, ((l.end - l.start) / 60000) * 0.85));
  const tag = [l.kind, l.detail].filter((x) => x && x !== 'Cours').join(' · ');
  return (
    <View style={[s.lesson, { minHeight }]}>
      <View style={s.hours}>
        <Text style={s.hour}>{time(l.start)}</Text>
        <Text style={s.hourEnd}>{time(l.end)}</Text>
      </View>
      <View style={[s.lessonBody, { borderLeftColor: color }, current && s.lessonNow, l.end < now && { opacity: 0.55 }]}>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Text style={s.lessonTitle}>{l.subject.toUpperCase()}</Text>
          {tag ? (
            <View style={[s.tag, l.kind === 'Examen' && { backgroundColor: C.redFill }]}>
              <Text style={[s.tagText, l.kind === 'Examen' && { color: '#fff' }]}>{tag}</Text>
            </View>
          ) : null}
        </View>
        {l.teacher ? <Text style={s.small}>{l.teacher}</Text> : null}
        {l.room ? <Text style={s.small}>{l.room}</Text> : null}
        {current ? <Text style={s.nowText}>En cours</Text> : null}
      </View>
    </View>
  );
}

/** Cours d'une journée, avec les pauses entre eux. */
export function DayLessons({ lessons, now }: { lessons: Lesson[]; now: number }) {
  const s = useStyles();
  return lessons.map((l, i) => {
    const gap = i ? Math.round((l.start - lessons[i - 1].end) / 60000) : 0;
    const h = Math.floor(gap / 60), m = gap % 60;
    return (
      <View key={l.uid}>
        {gap >= 10 ? (
          <View style={s.gap}>
            <Text style={s.small}>Pause · {[h ? `${h} h` : '', m ? `${m} min` : ''].filter(Boolean).join(' ')}</Text>
          </View>
        ) : null}
        <LessonRow lesson={l} now={now} />
      </View>
    );
  });
}

export function HomeworkRow({ item, onToggle, onPress }: {
  item: Homework; onToggle: () => void; onPress?: () => void;
}) {
  const s = useStyles();
  const C = useTheme();
  return (
    <View style={[s.hw, { borderLeftColor: subjectColor(item.subject) }]}>
      <Pressable style={{ flex: 1 }} onPress={onPress} disabled={!onPress}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text style={[s.hwSubject, { flexShrink: 1 }]}>{item.subject.toUpperCase()}</Text>
          {item.source === 'moodle' ? <View style={s.tag}><Text style={s.tagText}>Moodle</Text></View> : null}
        </View>
        {/* Clé : Android n'applique pas toujours un changement de texte barré sur un texte déjà affiché. */}
        <Text key={item.done ? 'fait' : 'afaire'}
          style={[s.hwText, item.done ? { color: C.muted, textDecorationLine: 'line-through' } : { textDecorationLine: 'none' }]}>
          {item.text}
        </Text>
      </Pressable>
      <Pressable
        onPress={onToggle}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: item.done }}
        accessibilityLabel={`Fait : ${item.text}`}
        style={s.check}>
        <Ionicons name={item.done ? 'checkmark-circle' : 'ellipse-outline'} size={27} color={item.done ? C.green : C.muted} />
        <Text style={[s.checkText, item.done && { color: C.green }]}>{item.done ? 'Fait' : 'À faire'}</Text>
      </Pressable>
    </View>
  );
}

export function Field({ label, ...props }: TextInputProps & { label: string }) {
  const s = useStyles();
  const C = useTheme();
  return (
    <View style={{ gap: 6 }}>
      <Text style={s.label}>{label}</Text>
      <TextInput accessibilityLabel={label} placeholderTextColor={C.faint} {...props} style={[s.input, props.style]} />
    </View>
  );
}

export function Button({ label, onPress, kind = 'main' }: {
  label: string; onPress: () => void; kind?: 'main' | 'plain' | 'danger';
}) {
  const s = useStyles();
  const C = useTheme();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={[s.btn, kind === 'danger' && s.btnDanger, kind === 'plain' && s.btnPlain]}>
      <Text style={[s.btnText, kind === 'danger' && { color: C.red }, kind === 'plain' && { color: C.green }]}>{label}</Text>
    </Pressable>
  );
}

export function Segments<T extends string | number>({ options, value, onChange }: {
  options: { value: T; label: string }[]; value: T; onChange: (v: T) => void;
}) {
  const s = useStyles();
  return (
    <View style={s.segs}>
      {options.map((o) => (
        <Pressable
          key={o.value}
          accessibilityRole="tab"
          accessibilityState={{ selected: o.value === value }}
          onPress={() => onChange(o.value)}
          style={[s.seg, o.value === value && s.segOn]}>
          <Text style={[s.segText, o.value === value && { color: '#fff' }]}>{o.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const useStyles = makeStyles((C) => ({
  header: { backgroundColor: C.fill, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 6 },
  headerTitle: { color: '#fff', fontSize: 19, fontWeight: '700' },
  headerSub: { color: '#D5EBE2', fontSize: 13, marginTop: 1 },
  iconBtn: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center' },
  card: { backgroundColor: C.card, borderRadius: 10, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, borderColor: C.line },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 9, padding: 13, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.line },
  cardTitle: { flex: 1, fontSize: 16, fontWeight: '700', color: C.greenDark },
  empty: { color: C.muted, padding: 18, textAlign: 'center', fontSize: 14 },
  lesson: { flexDirection: 'row', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.line, backgroundColor: C.card },
  gap: { paddingVertical: 10, alignItems: 'center', backgroundColor: C.bg },
  hours: { width: 58, paddingVertical: 9, alignItems: 'center', justifyContent: 'space-between' },
  hour: { fontSize: 13, fontWeight: '700', color: C.text },
  hourEnd: { fontSize: 12, color: C.muted },
  lessonBody: { flex: 1, borderLeftWidth: 5, paddingHorizontal: 11, paddingVertical: 9, gap: 3 },
  lessonNow: { backgroundColor: C.greenSoft },
  lessonTitle: { flex: 1, fontSize: 14, fontWeight: '700', color: C.text },
  small: { fontSize: 13, color: C.muted },
  nowText: { fontSize: 12, fontWeight: '700', color: C.green },
  tag: { backgroundColor: C.tag, borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2, alignSelf: 'flex-start' },
  tagText: { fontSize: 11, fontWeight: '700', color: C.tagText },
  hw: { flexDirection: 'row', borderLeftWidth: 5, backgroundColor: C.card, padding: 11, gap: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.line },
  hwSubject: { fontSize: 13, fontWeight: '700', color: C.text },
  hwText: { fontSize: 15, color: C.text, marginTop: 4, lineHeight: 20 },
  check: { width: 52, alignItems: 'center', justifyContent: 'center', minHeight: 44 },
  checkText: { fontSize: 11, color: C.muted },
  label: { fontSize: 13, fontWeight: '600', color: C.muted },
  input: { backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: 8, padding: 12, fontSize: 16, color: C.text },
  btn: { backgroundColor: C.fill, borderRadius: 8, padding: 14, alignItems: 'center' },
  btnDanger: { backgroundColor: 'transparent', borderWidth: 1, borderColor: C.red },
  btnPlain: { backgroundColor: 'transparent', borderWidth: 1, borderColor: C.green },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  segs: { flexDirection: 'row', backgroundColor: C.card, borderRadius: 8, borderWidth: 1, borderColor: C.green, overflow: 'hidden' },
  seg: { flex: 1, paddingVertical: 10, alignItems: 'center' },
  segOn: { backgroundColor: C.fill },
  segText: { color: C.green, fontWeight: '600', fontSize: 14 },
}));
