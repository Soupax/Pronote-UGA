import { Ionicons } from '@expo/vector-icons';
import { router, usePathname } from 'expo-router';
import { type ComponentProps, type ReactNode, useRef } from 'react';
import { ActivityIndicator, Animated, Platform, Pressable, StyleSheet, Switch, Text, TextInput, View, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { pronoteTime } from '@/lib/dates';
import { useWide } from '@/lib/layout';
import { usePendingHomeworkCount } from '@/lib/nav';
import type { Homework, Lesson } from '@/lib/types';
import { useStore } from '@/store';
import { makeStyles, subjectColor, useTheme } from '@/theme';
import { Avatar } from './avatar';
import { usePronoteDrawer } from './pronote-drawer';

export type IconName = ComponentProps<typeof Ionicons>['name'];

/**
 * Motif radial officiel Pronote autour de l'avatar : rayons jaune citron (#FFF35C)
 * orientés en arc concentrique, plus épais en haut à gauche et s'affinant vers le bas.
 */
const SUNBURST: { left: number; top: number; w: number; h: number; rot: string }[] = [
  { left: -4, top: 15, w: 16, h: 4, rot: '38deg' },
  { left: 22, top: 1, w: 18, h: 4, rot: '44deg' },
  { left: 53, top: 17, w: 16, h: 3.6, rot: '42deg' },
  { left: 74, top: 2, w: 17, h: 3.6, rot: '46deg' },
  { left: 8, top: 38, w: 14, h: 3.4, rot: '34deg' },
  { left: 61, top: 41, w: 16, h: 3.4, rot: '36deg' },
  { left: -8, top: 53, w: 14, h: 3, rot: '27deg' },
  { left: 2, top: 69, w: 14, h: 2.8, rot: '23deg' },
  { left: 70, top: 62, w: 11, h: 2.5, rot: '28deg' },
  { left: 48, top: 73, w: 12, h: 2.5, rot: '24deg' },
  { left: 76, top: 76, w: 9, h: 2.2, rot: '22deg' },
];

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type PressableScaleProps = Omit<ComponentProps<typeof Pressable>, 'style'> & { style?: StyleProp<ViewStyle> };

/**
 * Effet de clic partagé : le bouton rétrécit légèrement sous le doigt (ou le curseur)
 * puis rebondit avec un ressort, pour confirmer la pression — téléphone et ordinateur.
 */
export function PressableScale({ style, onPressIn, onPressOut, ...rest }: PressableScaleProps) {
  const scale = useRef(new Animated.Value(1)).current;
  const animate = (toValue: number) =>
    Animated.spring(scale, { toValue, useNativeDriver: Platform.OS !== 'web', speed: 40, bounciness: 6 }).start();
  return (
    <AnimatedPressable
      {...rest}
      onPressIn={(e) => {
        animate(0.93);
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        animate(1);
        onPressOut?.(e);
      }}
      style={[style, { transform: [{ scale }] }]}
    />
  );
}

/** Bouton menu 3 barres décroissantes alignées à droite façon Pronote, avec pastille jaune optionnelle. */
function PronoteMenuBtn({ badge, onPress }: { badge: number; onPress: () => void }) {
  const s = useStyles();
  return (
    <PressableScale accessibilityRole="button" accessibilityLabel="Ouvrir le menu" onPress={onPress} style={s.iconBtn}>
      <View style={s.menuBars}>
        <View style={[s.menuBar, { width: 22 }]} />
        <View style={[s.menuBar, { width: 16 }]} />
        <View style={[s.menuBar, { width: 10 }]} />
      </View>
      {badge > 0 ? (
        <View style={s.menuBadge}>
          <Text style={s.menuBadgeText}>{badge > 9 ? '9+' : badge}</Text>
        </View>
      ) : null}
    </PressableScale>
  );
}

/**
 * En-tête officiel Pronote : bande noire sous la barre d'état, puis bandeau vert courbé
 * posé sur le fond de l'écran (évite tout coin noir en mode clair), avec motif radial jaune,
 * avatar circulaire, nom en haut à gauche, titre centré en bas, et boutons Accueil + Menu à droite.
 */
export function Header({ title, subtitle, left, right, hideNav, underTabBar, onHomePress }: {
  title: string; subtitle?: string; left?: ReactNode; right?: ReactNode; hideNav?: boolean; underTabBar?: boolean; onHomePress?: () => void;
}) {
  const s = useStyles();
  const C = useTheme();
  const { top } = useSafeAreaInsets();
  const wide = useWide();
  const path = usePathname();
  const { openDrawer } = usePronoteDrawer();
  const { settings, refresh } = useStore();
  const pendingCount = usePendingHomeworkCount();
  const hasProfile = settings.name !== '' || settings.lastName !== '';
  const studentLabel = `${settings.lastName.toUpperCase()} ${settings.name}`.trim();
  const showPronoteChrome = hasProfile && !hideNav;
  const showMobileProfile = showPronoteChrome && !wide && !left;
  // Les écrans secondaires (flèche retour, hideNav ou bureau large) utilisent un en-tête compact parfaitement centré.
  const compact = wide || Boolean(left) || !showMobileProfile;

  return (
    <View style={[s.headerOuter, underTabBar && { backgroundColor: C.tabBg }]}>
      {top > 0 ? <View style={[s.statusSpacer, { height: top }]} /> : null}
      <View style={[s.headerWrap, compact && s.headerWrapCompact, wide && s.headerWrapWide]}>
        {/* Motif radial jaune Pronote (uniquement sur les pages principales mobiles avec avatar) */}
        {showMobileProfile ? (
          <View pointerEvents="none" style={s.sunburstBox}>
            {SUNBURST.map((c, i) => (
              <View
                key={i}
                style={[
                  s.sunburstDash,
                  { left: c.left, top: c.top, width: c.w, height: c.h, transform: [{ rotate: c.rot }] },
                ]}
              />
            ))}
          </View>
        ) : null}

        <View style={[s.headerTopRow, compact && s.headerTopRowCompact]}>
          {left ? (
            <View style={s.headerLeftCompact}>{left}</View>
          ) : showMobileProfile ? (
            <PressableScale
              accessibilityRole="button"
              accessibilityLabel="Profil et réglages"
              onPress={() => router.push('/reglages')}
              style={s.headerProfile}>
              <View style={s.headerAvatarWrap}>
                <Avatar size={46} borderWidth={1.5} />
              </View>
              <Text style={s.studentNameTop} numberOfLines={1}>{studentLabel}</Text>
            </PressableScale>
          ) : (
            <View style={{ flex: 1 }} />
          )}

          <View style={s.headerRight}>
            {right}
            {showPronoteChrome && !wide ? (
              <>
                <IconBtn
                  name="home"
                  label="Page d'accueil"
                  onPress={() => {
                    if (router.canDismiss()) router.dismissAll();
                    if (path !== '/') {
                      router.navigate('/');
                    } else if (onHomePress) {
                      onHomePress();
                    } else {
                      void refresh();
                    }
                  }}
                />
                <PronoteMenuBtn badge={pendingCount} onPress={openDrawer} />
              </>
            ) : null}
          </View>
        </View>

        <View pointerEvents="none" style={[s.headerTitleBox, compact && s.headerTitleBoxCompact]}>
          <Text style={s.headerTitle} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>{title}</Text>
          {subtitle ? <Text style={s.headerSub} numberOfLines={1}>{subtitle}</Text> : null}
        </View>
      </View>
    </View>
  );
}

export function IconBtn({ name, label, onPress, color = '#fff' }: {
  name: IconName; label: string; onPress: () => void; color?: string;
}) {
  const s = useStyles();
  return (
    <PressableScale accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={s.iconBtn}>
      <Ionicons name={name} size={22} color={color} />
    </PressableScale>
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
  const thumb = web ? { thumbColor: '#FFFFFF', activeThumbColor: '#FFFFFF' } : null;
  return (
    <Switch accessibilityLabel={label} value={value} onValueChange={onChange} disabled={disabled}
      trackColor={{ true: C.green, false: web ? C.faint : undefined }} {...thumb} />
  );
}

/** Section / widget façon page d'accueil Pronote : pilule « Tout voir ↗ », titre centré, filigrane en bas à droite. */
export function PronoteWidget({ title, onMore, watermark, children }: {
  title?: string; onMore?: () => void; watermark?: IconName; children: ReactNode;
}) {
  const s = useStyles();
  const C = useTheme();
  return (
    <View style={s.widget}>
      {watermark ? (
        <View pointerEvents="none" style={s.watermark}>
          <Ionicons name={watermark} size={118} color={C.watermark} />
        </View>
      ) : null}
      {onMore ? (
        <View style={s.widgetTopBar}>
          <PressableScale accessibilityRole="button" onPress={onMore} style={s.morePill}>
            <Text style={s.moreText}>Tout voir</Text>
            <Ionicons name="arrow-up" size={13} color={C.text} style={{ transform: [{ rotate: '45deg' }] }} />
          </PressableScale>
        </View>
      ) : null}
      {title ? <Text style={s.widgetTitle}>{title}</Text> : null}
      {children}
    </View>
  );
}

/** Onglets soulignés pleine largeur façon Pronote (« À venir | Hebdomadaire », « Date | Matière »). */
export function PronoteTabs<T extends string>({ options, value, onChange }: {
  options: { value: T; label: string }[]; value: T; onChange: (v: T) => void;
}) {
  const s = useStyles();
  return (
    <View style={s.tabsBar}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <PressableScale
            key={o.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(o.value)}
            style={[s.tabItem, on && s.tabItemOn]}>
            <Text style={[s.tabLabel, on && s.tabLabelOn]} numberOfLines={1}>{o.label}</Text>
            {on ? <View style={s.tabIndicator} /> : null}
          </PressableScale>
        );
      })}
    </View>
  );
}

/** Barre de sélection bordée de vert Pronote : `< lun. 04 janv. >` ou menu déroulant `Toutes les matières ⌄`. */
export function PronoteSelector({ label, onPrev, onNext, onPress, dropdown, compact }: {
  label: string; onPrev?: () => void; onNext?: () => void; onPress?: () => void; dropdown?: boolean; compact?: boolean;
}) {
  const s = useStyles();
  const C = useTheme();
  return (
    <View style={[s.selector, compact && s.selectorCompact]}>
      {onPrev ? (
        <PressableScale accessibilityRole="button" accessibilityLabel="Précédent" onPress={onPrev} style={s.selChevron}>
          <Ionicons name="chevron-back" size={19} color={C.text} />
        </PressableScale>
      ) : dropdown ? <View style={{ width: 32 }} /> : null}

      <PressableScale
        accessibilityRole={onPress ? 'button' : undefined}
        disabled={!onPress}
        onPress={onPress}
        style={s.selCenter}>
        <Text style={s.selText} numberOfLines={1}>{label}</Text>
      </PressableScale>

      {onNext ? (
        <PressableScale accessibilityRole="button" accessibilityLabel="Suivant" onPress={onNext} style={s.selChevron}>
          <Ionicons name="chevron-forward" size={19} color={C.text} />
        </PressableScale>
      ) : dropdown ? (
        <PressableScale accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={s.selChevron}>
          <Ionicons name="chevron-down" size={18} color={C.muted} />
        </PressableScale>
      ) : null}
    </View>
  );
}

/** Bouton flottant circulaire vert Pronote (bas droite). */
export function Fab({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  const s = useStyles();
  return (
    <PressableScale accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={s.fab}>
      <Ionicons name={icon} size={26} color="#FFFFFF" />
    </PressableScale>
  );
}

/** Carte standard pour les formulaires et réglages. */
export function Card({ title, icon, children }: {
  title: string; icon: IconName; children: ReactNode;
}) {
  const s = useStyles();
  const C = useTheme();
  return (
    <View style={s.card}>
      <View style={s.cardHead}>
        <Ionicons name={icon} size={19} color={C.green} />
        <Text style={s.cardTitle}>{title}</Text>
      </View>
      {children}
    </View>
  );
}

export function Empty({ text, icon }: { text: string; icon?: IconName }) {
  const s = useStyles();
  const C = useTheme();
  return (
    <View style={s.emptyBox}>
      {icon ? (
        <View style={s.emptyIcon}>
          <Ionicons name={icon} size={36} color={C.green} />
        </View>
      ) : null}
      <Text style={s.empty}>{text}</Text>
    </View>
  );
}

/** Ligne de cours façon Emploi du temps Pronote officiel : heures à gauche, barre colorée arrondie, texte épuré. */
export function LessonRow({ lesson: l, now, isFirst, isLast }: {
  lesson: Lesson; now: number; isFirst?: boolean; isLast?: boolean;
}) {
  const s = useStyles();
  const C = useTheme();
  const current = now >= l.start && now < l.end;
  const color = subjectColor(l.subject);
  const minHeight = Math.min(138, Math.max(66, ((l.end - l.start) / 60000) * 0.72));
  const tag = [l.kind, l.detail].filter((x) => x && x !== 'Cours').join(' · ');

  return (
    <View style={[s.lesson, { minHeight }, current && s.lessonNow, l.end < now && { opacity: 0.58 }]}>
      <View style={s.hours}>
        <Text style={[s.hour, isFirst && s.hourStrong]}>{pronoteTime(l.start)}</Text>
        <Text style={[s.hourEnd, isLast && s.hourStrong]}>{pronoteTime(l.end)}</Text>
      </View>
      <View style={[s.lessonBar, { backgroundColor: color }]} />
      <View style={s.lessonBody}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <Text style={s.lessonTitle}>{l.subject.toUpperCase()}</Text>
          {tag ? (
            <View style={[s.tag, l.kind === 'Examen' && { backgroundColor: C.redFill }]}>
              <Text style={[s.tagText, l.kind === 'Examen' && { color: '#fff' }]}>{tag}</Text>
            </View>
          ) : null}
        </View>
        {l.teacher ? <Text style={s.lessonSub}>{l.teacher}</Text> : null}
        {l.room ? <Text style={s.lessonSub}>{l.room}</Text> : null}
        {current ? <Text style={s.nowText}>● En cours</Text> : null}
      </View>
    </View>
  );
}

/** Cours d'une journée, avec créneaux « Pas de cours » et icône repas du midi façon Pronote. */
export function DayLessons({ lessons, now }: { lessons: Lesson[]; now: number }) {
  const s = useStyles();
  const C = useTheme();
  return (
    <View style={s.dayList}>
      {lessons.map((l, i) => {
        const prev = i ? lessons[i - 1] : null;
        const gap = prev ? Math.round((l.start - prev.end) / 60000) : 0;
        const startHour = prev ? new Date(prev.end).getHours() + new Date(prev.end).getMinutes() / 60 : 0;
        const endHour = new Date(l.start).getHours() + new Date(l.start).getMinutes() / 60;
        const isLunch = gap >= 30 && startHour >= 11 && endHour <= 14.5;
        return (
          <View key={l.uid}>
            {prev && gap >= 15 ? (
              <View style={s.gapRow}>
                <View style={s.hours}>
                  <Text style={s.hourEnd}>{pronoteTime(prev.end)}</Text>
                  {isLunch ? <Text style={s.hourEnd}>{pronoteTime(l.start)}</Text> : null}
                </View>
                <View style={s.gapBar} />
                <View style={s.gapContent}>
                  {isLunch ? (
                    <Ionicons name="restaurant" size={18} color={C.muted} />
                  ) : (
                    <Text style={s.noClass}>Pas de cours</Text>
                  )}
                </View>
              </View>
            ) : null}
            <LessonRow lesson={l} now={now} isFirst={i === 0} isLast={i === lessons.length - 1} />
          </View>
        );
      })}
    </View>
  );
}

/** Carte de devoir façon Pronote : barre matière, badge bleu « Non Fait / Fait », bouton optionnel et case « J'ai terminé ». */
export function HomeworkRow({ item, onToggle, onPress, actionLabel }: {
  item: Homework; onToggle: () => void; onPress?: () => void; actionLabel?: string;
}) {
  const s = useStyles();
  const C = useTheme();
  return (
    <View style={s.hw}>
      <View style={s.hwHead}>
        <View style={[s.hwBar, { backgroundColor: subjectColor(item.subject) }]} />
        <View style={{ flex: 1 }}>
          <Text style={[s.hwSubject, item.done && { color: C.muted }]}>{item.subject.toUpperCase()}</Text>
          {item.source === 'moodle' ? <Text style={s.hwMeta}>Devoir Moodle</Text> : null}
        </View>
        <View style={s.statusBadge}>
          <Text style={s.statusBadgeText}>{item.done ? 'Fait' : 'Non Fait'}</Text>
        </View>
      </View>

      {item.text ? (
        <Pressable onPress={onPress} disabled={!onPress}>
          <Text style={[s.hwText, item.done && { color: C.muted }]}>{item.text}</Text>
        </Pressable>
      ) : null}

      <View style={s.hwFooter}>
        {onPress && actionLabel ? (
          <PressableScale accessibilityRole="button" onPress={onPress} style={s.hwActionPill}>
            <Text style={s.hwActionText}>{actionLabel}</Text>
          </PressableScale>
        ) : <View />}

        <PressableScale
          onPress={onToggle}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: item.done }}
          accessibilityLabel={`J'ai terminé : ${item.text || item.subject}`}
          style={s.doneCheck}>
          <View style={[s.checkbox, item.done && s.checkboxOn]}>
            {item.done ? <Ionicons name="checkmark" size={14} color={C.chipOnText} /> : null}
          </View>
          <Text style={s.doneLabel}>J’ai terminé</Text>
        </PressableScale>
      </View>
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
    <PressableScale accessibilityRole="button" onPress={onPress} style={[s.btn, kind === 'danger' && s.btnDanger, kind === 'plain' && s.btnPlain]}>
      <Text style={[s.btnText, kind === 'danger' && { color: C.red }, kind === 'plain' && { color: C.green }]}>{label}</Text>
    </PressableScale>
  );
}

export function Segments<T extends string | number>({ options, value, onChange }: {
  options: { value: T; label: string }[]; value: T; onChange: (v: T) => void;
}) {
  const s = useStyles();
  return (
    <View style={s.segs}>
      {options.map((o) => (
        <PressableScale
          key={o.value}
          accessibilityRole="tab"
          accessibilityState={{ selected: o.value === value }}
          onPress={() => onChange(o.value)}
          style={[s.seg, o.value === value && s.segOn]}>
          <Text style={[s.segText, o.value === value && { color: '#fff' }]}>{o.label}</Text>
        </PressableScale>
      ))}
    </View>
  );
}

const useStyles = makeStyles((C) => ({
  headerOuter: {
    backgroundColor: C.bg,
  },
  statusSpacer: {
    backgroundColor: '#000000',
  },
  headerWrap: {
    backgroundColor: C.header,
    borderBottomLeftRadius: 18,
    borderBottomRightRadius: 18,
    paddingHorizontal: 14,
    height: 82,
    justifyContent: 'center',
    overflow: 'hidden',
  },
  headerWrapCompact: {
    height: 58,
  },
  headerWrapWide: {
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
  },
  sunburstBox: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: 110,
    height: 82,
  },
  sunburstDash: {
    position: 'absolute',
    borderRadius: 2,
    backgroundColor: C.headerAccent,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 82,
  },
  headerTopRowCompact: {
    height: 58,
  },
  headerLeftCompact: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerProfile: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingTop: 10,
    paddingRight: 8,
    height: 82,
  },
  headerAvatarWrap: {
    marginTop: 8,
  },
  studentNameTop: { color: C.headerSub, fontSize: 14, fontWeight: '400', flexShrink: 1, marginTop: 0 },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  headerTitleBox: {
    position: 'absolute',
    left: 72,
    right: 72,
    bottom: 14,
    alignItems: 'center',
  },
  headerTitleBoxCompact: {
    left: 56,
    right: 56,
    top: 0,
    bottom: 0,
    justifyContent: 'center',
  },
  headerTitle: { color: '#FFFFFF', fontSize: 17, fontWeight: '700', textAlign: 'center' },
  headerSub: { color: C.headerSub, fontSize: 11.5, marginTop: 0, textAlign: 'center' },
  iconBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', position: 'relative' },
  menuBars: { alignItems: 'flex-end', gap: 4.5 },
  menuBar: { height: 2.8, borderRadius: 2, backgroundColor: '#FFFFFF' },
  menuBadge: {
    position: 'absolute',
    right: 2,
    bottom: 3,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: C.badgeYellow,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  menuBadgeText: { color: C.badgeYellowText, fontSize: 10.5, fontWeight: '800' },

  widget: {
    backgroundColor: C.card,
    paddingTop: 10,
    paddingBottom: 14,
    overflow: 'hidden',
    position: 'relative',
  },
  watermark: {
    position: 'absolute',
    right: -12,
    bottom: -16,
  },
  widgetTopBar: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingHorizontal: 14,
    marginBottom: 4,
  },
  morePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: C.tealBorder,
    backgroundColor: C.soft,
  },
  moreText: { color: C.text, fontSize: 12.5, fontWeight: '600' },
  widgetTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: C.text,
    textAlign: 'center',
    paddingHorizontal: 16,
    marginBottom: 12,
  },

  tabsBar: {
    flexDirection: 'row',
    backgroundColor: C.tabBg,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.line,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 13,
    position: 'relative',
  },
  tabItemOn: { backgroundColor: C.tabActiveBg },
  tabLabel: { fontSize: 14.5, fontWeight: '500', color: C.muted },
  tabLabelOn: { color: C.text, fontWeight: '700' },
  tabIndicator: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 3,
    backgroundColor: C.tabIndicator,
  },

  selector: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.soft,
    borderWidth: 1,
    borderColor: C.tealBorder,
    borderRadius: 6,
    minHeight: 42,
    paddingHorizontal: 4,
  },
  selectorCompact: {
    alignSelf: 'center',
    minWidth: 210,
    maxWidth: 260,
  },
  selChevron: { width: 36, height: 38, alignItems: 'center', justifyContent: 'center' },
  selCenter: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 8 },
  selText: { color: C.text, fontSize: 15, fontWeight: '600' },

  fab: {
    position: 'absolute',
    right: 18,
    bottom: 20,
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: C.header,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.32,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },

  card: { backgroundColor: C.card, borderRadius: 10, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, borderColor: C.line },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 9, padding: 13, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.line },
  cardTitle: { flex: 1, fontSize: 16, fontWeight: '700', color: C.greenDark },
  emptyBox: { alignItems: 'center', justifyContent: 'center', paddingVertical: 28, paddingHorizontal: 20, gap: 12 },
  emptyIcon: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: C.greenSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: { color: C.muted, textAlign: 'center', fontSize: 14.5, lineHeight: 20 },

  dayList: { paddingVertical: 6, paddingHorizontal: 14, gap: 10 },
  lesson: { flexDirection: 'row', alignItems: 'stretch', paddingVertical: 3, borderRadius: 6 },
  lessonNow: { backgroundColor: C.greenSoft, paddingRight: 8 },
  hours: { width: 52, paddingRight: 10, alignItems: 'flex-end', justifyContent: 'space-between', paddingVertical: 1 },
  hour: { fontSize: 13.5, fontWeight: '500', color: C.muted },
  hourEnd: { fontSize: 13, color: C.muted },
  hourStrong: { fontWeight: '700', color: C.text },
  lessonBar: { width: 5, borderRadius: 3, marginVertical: 2 },
  lessonBody: { flex: 1, paddingLeft: 12, paddingVertical: 2, gap: 2 },
  lessonTitle: { fontSize: 14.5, fontWeight: '700', color: C.text, letterSpacing: 0.2 },
  lessonSub: { fontSize: 13.5, color: C.muted },
  nowText: { fontSize: 12, fontWeight: '700', color: C.green, marginTop: 2 },
  gapRow: { flexDirection: 'row', alignItems: 'stretch', minHeight: 40, marginBottom: 10 },
  gapBar: { width: 5, borderRadius: 3, backgroundColor: C.faint, opacity: 0.65, marginVertical: 2 },
  gapContent: { flex: 1, paddingLeft: 12, justifyContent: 'center' },
  noClass: { fontSize: 14, fontStyle: 'italic', color: C.muted },
  tag: { backgroundColor: C.tag, borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2 },
  tagText: { fontSize: 11, fontWeight: '700', color: C.tagText },

  hw: {
    paddingHorizontal: 16,
    paddingVertical: 13,
    gap: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.tealBorder,
  },
  hwHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  hwBar: { width: 4, minHeight: 22, alignSelf: 'stretch', borderRadius: 2 },
  hwSubject: { fontSize: 14.5, fontWeight: '700', color: C.text, letterSpacing: 0.2 },
  hwMeta: { fontSize: 12.5, color: C.muted, marginTop: 1 },
  statusBadge: {
    backgroundColor: C.statusBlue,
    borderRadius: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  statusBadgeText: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '600' },
  hwText: { fontSize: 14.5, color: C.text, lineHeight: 20, paddingLeft: 14 },
  hwFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: 14,
    marginTop: 2,
  },
  hwActionPill: {
    borderWidth: 1,
    borderColor: C.tealBorder,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 5,
  },
  hwActionText: { color: C.text, fontSize: 12.5, fontWeight: '600' },
  doneCheck: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 },
  checkbox: {
    width: 19,
    height: 19,
    borderRadius: 4,
    borderWidth: 1.6,
    borderColor: C.muted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxOn: {
    backgroundColor: C.chipOnBg,
    borderColor: C.chipOnBg,
  },
  doneLabel: { fontSize: 13.5, color: C.text },

  label: { fontSize: 13, fontWeight: '600', color: C.muted },
  input: { backgroundColor: C.card, borderWidth: 1, borderColor: C.tealBorder, borderRadius: 6, padding: 12, fontSize: 16, color: C.text },
  btn: { backgroundColor: C.header, borderRadius: 6, padding: 14, alignItems: 'center' },
  btnDanger: { backgroundColor: 'transparent', borderWidth: 1, borderColor: C.red },
  btnPlain: { backgroundColor: 'transparent', borderWidth: 1, borderColor: C.tealBorder },
  btnText: { color: '#fff', fontSize: 15.5, fontWeight: '700' },
  segs: { flexDirection: 'row', backgroundColor: C.soft, borderRadius: 6, borderWidth: 1, borderColor: C.tealBorder, overflow: 'hidden' },
  seg: { flex: 1, paddingVertical: 10, alignItems: 'center' },
  segOn: { backgroundColor: C.header },
  segText: { color: C.text, fontWeight: '600', fontSize: 14 },
}));
