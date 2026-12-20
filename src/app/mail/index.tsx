import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Platform, Pressable, RefreshControl, StyleSheet, Text, TextInput, View } from 'react-native';

import { FormScreen } from '@/components/form-screen';
import { MailReader } from '@/components/mail-reader';
import { Button, Empty, Fab, Field, Header, PronoteTabs, RefreshBtn, Segments, Toggle } from '@/components/ui';
import { alert } from '@/lib/alert';
import { dayKey, pronoteShortDate, time } from '@/lib/dates';
import { desktop, thisDevice } from '@/lib/desktop';
import { useWide } from '@/lib/layout';
import { listMail, mailAccount, mailExpires, mailLogin, mailLogout, mailRenewal, type Folder, type Renewal } from '@/lib/mail';
import { mailNotifyOn, markMailSeen, setMailNotify } from '@/lib/mail-watch';
import { canLock } from '@/lib/storage';
import { LoginError, MAIL_DOMAIN, type MailSummary } from '@/lib/zimbra';
import { useStore } from '@/store';
import { makeStyles, useTheme } from '@/theme';

function Login({ notice, onDone }: { notice: string; onDone: () => void }) {
  const C = useTheme();
  const [user, setUser] = useState('');
  const [password, setPassword] = useState('');
  const [stay, setStay] = useState(false);
  const [renewal, setRenewal] = useState<Renewal>('ask');
  const lockable = canLock();
  const keepable = !desktop || desktop.secret.encrypted;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(notice);

  const submit = async () => {
    if (busy) return;
    if (!user.trim() || !password) return setError('Entre ton identifiant et ton mot de passe.');
    setBusy(true);
    setError('');
    try {
      const wanted = stay ? renewal : null;
      const applied = await mailLogin(user, password, wanted);
      if (wanted === 'lock' && applied !== 'lock')
        alert('Biométrie non activée', 'Tu es connecté, mais le mot de passe n’est pas enregistré : tu le retaperas à l’expiration.');
      onDone();
    } catch (e) {
      setError(`Connexion impossible : ${e instanceof Error ? e.message : 'erreur'}.`);
      setBusy(false);
    }
  };

  if (Platform.OS === 'web' && !desktop) return <FormScreen title="Webmail"><Empty icon="mail-outline" text="Disponible dans l’app pour téléphone ou ordinateur." /></FormScreen>;
  return (
    <FormScreen title="Webmail" error={error}>
      <Field label="Identifiant" value={user} onChangeText={setUser} placeholder="prenom.nom" autoCapitalize="none" autoCorrect={false} keyboardType="email-address" autoComplete="username" />
      <Text style={{ color: C.muted }}>@{MAIL_DOMAIN} est ajouté automatiquement.</Text>
      <Field label="Mot de passe" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoCorrect={false} autoComplete="password" />
      {keepable ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Text style={{ flex: 1, color: C.text, fontSize: 15 }}>Rester connecté</Text>
          <Toggle label="Rester connecté" value={stay} onChange={setStay} />
        </View>
      ) : null}
      {stay ? (
        <View style={{ gap: 8 }}>
          <Text style={{ color: C.muted, fontSize: 13, fontWeight: '600' }}>Quand la session expire</Text>
          <Segments<Renewal> value={renewal} onChange={setRenewal} options={[
            { value: 'ask', label: 'Retaper' },
            ...(lockable ? [{ value: 'lock' as const, label: 'Biométrie' }] : []),
            { value: 'auto', label: 'Automatique' },
          ]} />
        </View>
      ) : null}
      <Button label={busy ? 'Connexion…' : 'Se connecter'} onPress={submit} />
      <Text style={{ color: C.muted, fontSize: 13 }}>
        {!keepable
          ? 'Aucun trousseau sécurisé sur cet ordinateur (KWallet ou GNOME Keyring) : la connexion dure jusqu’à la fermeture de l’app.'
          : !stay
          ? 'Rien n’est enregistré : tu devras te reconnecter après la fermeture de l’app.'
          : {
              ask: 'La session est chiffrée. Le mot de passe n’est pas enregistré : tu le retapes à l’expiration.',
              lock: 'Le mot de passe est chiffré et verrouillé par ta biométrie, demandée maintenant puis à chaque expiration.',
              auto: `Le mot de passe est chiffré sur ${thisDevice} et utilisé sans rien te demander. C’est le choix le moins protégé.`,
            }[renewal]}
      </Text>
    </FormScreen>
  );
}

function Inbox({ onLogout }: { onLogout: (notice: string) => void }) {
  const s = useStyles();
  const C = useTheme();
  const wide = useWide();
  const { today, now } = useStore();
  const [selected, setSelected] = useState('');
  const [folder, setFolder] = useState<Folder>('inbox');
  const [list, setList] = useState<MailSummary[]>([]);
  const [more, setMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [bannerHidden, setBannerHidden] = useState(false);
  const seq = useRef(0);

  const fetchPage = useCallback(async (offset: number) => {
    const n = ++seq.current;
    setLoading(true);
    try {
      const r = await listMail(folder, offset);
      if (n !== seq.current) return;
      setError('');
      setMore(r.more);
      if (folder === 'inbox' && mailNotifyOn()) markMailSeen(r.list);
      setList((old) => {
        if (!offset) return r.list;
        const ids = new Set(old.map((m) => m.id));
        return [...old, ...r.list.filter((m) => !ids.has(m.id))];
      });
    } catch (e) {
      if (n !== seq.current) return;
      if (e instanceof LoginError) return onLogout('Session expirée ou refusée : reconnecte-toi.');
      setMore(false);
      setError(`Mails : ${e instanceof Error ? e.message : 'erreur'}.`);
    }
    setLoading(false);
  }, [folder, onLogout]);

  useFocusEffect(useCallback(() => void fetchPage(0), [fetchPage]));

  const logout = () =>
    alert('Déconnecter le webmail ?', `La session sera fermée sur le serveur, et les données du webmail effacées de ${thisDevice}.`, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Déconnecter',
        style: 'destructive',
        onPress: () => void mailLogout().then(async (ok) => {
          await setMailNotify(false).catch(() => {});
          onLogout(ok ? '' : `Déconnecté de ${thisDevice}, mais le serveur n’a pas confirmé la fin de session.`);
        }),
      },
    ]);

  const markRead = useCallback(() => {
    setList((l) => l.map((m) => (m.id === selected ? { ...m, unread: false } : m)));
  }, [selected]);
  const deleted = useCallback(() => {
    setList((l) => l.filter((m) => m.id !== selected));
    setSelected('');
  }, [selected]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return list.filter((m) => {
      if (unreadOnly && !m.unread) return false;
      if (!q) return true;
      return m.who.toLowerCase().includes(q) || m.subject.toLowerCase().includes(q) || m.excerpt.toLowerCase().includes(q);
    });
  }, [list, unreadOnly, query]);

  const expires = mailExpires();
  const inbox = (
    <View style={wide ? s.side : { flex: 1 }}>
      <PronoteTabs<Folder>
        value={folder}
        onChange={(f) => {
          setFolder(f);
          setList([]);
          setSelected('');
        }}
        options={[
          { value: 'inbox', label: 'Réception' },
          { value: 'sent', label: 'Envoyés' },
        ]}
      />

      {/* Compte connecté + bouton Déconnexion propre sous les onglets */}
      <View style={s.accountBar}>
        <Text style={s.accountEmail} numberOfLines={1}>{mailAccount()}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Se déconnecter du webmail" onPress={logout} style={s.logoutPill}>
          <Ionicons name="log-out-outline" size={14} color={C.red} />
          <Text style={s.logoutText}>Déconnexion</Text>
        </Pressable>
      </View>

      {/* Bandeau bleu informatif façon Discussions Pronote */}
      {expires > now && !bannerHidden ? (
        <View style={s.infoBanner}>
          <Ionicons name="information-circle" size={20} color={C.infoText} style={{ marginTop: 1 }} />
          <Text style={s.infoBannerText}>
            Session jusqu’au {pronoteShortDate(dayKey(expires))} à {time(expires)}
            {' · '}{{ ask: 'mot de passe à retaper', lock: 'biométrie', auto: 'renouvelée automatiquement' }[mailRenewal()]}
          </Text>
          <Pressable onPress={() => setBannerHidden(true)} accessibilityLabel="Fermer l’information" style={{ padding: 4 }}>
            <Ionicons name="close" size={18} color={C.infoText} />
          </Pressable>
        </View>
      ) : null}

      {/* Barre de filtre « Non lus » + loupe façon Discussions Pronote */}
      <View style={s.filterBar}>
        {searchOpen ? (
          <View style={s.searchWrap}>
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Rechercher un mail…"
              placeholderTextColor={C.faint}
              autoFocus
              style={s.searchInput}
            />
          </View>
        ) : <View style={{ flex: 1 }} />}

        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: unreadOnly }}
          onPress={() => setUnreadOnly((v) => !v)}
          style={s.unreadToggle}>
          <View style={[s.checkbox, unreadOnly && s.checkboxOn]}>
            {unreadOnly ? <Ionicons name="checkmark" size={13} color={C.chipOnText} /> : null}
          </View>
          <Text style={s.unreadText}>Non lus</Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Rechercher"
          onPress={() => {
            if (searchOpen) setQuery('');
            setSearchOpen((v) => !v);
          }}
          style={s.searchCircle}>
          <Ionicons name={searchOpen ? 'close' : 'search'} size={18} color="#FFFFFF" />
        </Pressable>
      </View>

      {error ? <Text style={s.error}>{error}</Text> : null}

      <FlatList
        data={visible}
        keyExtractor={(m) => m.id}
        contentContainerStyle={{ paddingBottom: 92 }}
        refreshControl={<RefreshControl refreshing={loading && list.length > 0} onRefresh={() => fetchPage(0)} colors={[C.green]} tintColor={C.green} />}
        ListEmptyComponent={
          loading
            ? <ActivityIndicator size="large" color={C.green} style={{ marginTop: 40 }} />
            : <Empty icon="mail-outline" text={unreadOnly ? 'Aucun message non lu' : 'Aucun message'} />
        }
        onEndReached={() => { if (more && !loading) void fetchPage(list.length); }}
        renderItem={({ item: m }) => (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: m.id === selected }}
            style={[s.row, wide && m.id === selected && { backgroundColor: C.tabActiveBg }]}
            onPress={() => (wide ? setSelected(m.id) : router.push({ pathname: '/mail/[id]', params: { id: m.id } }))}>
            <View style={[s.dot, m.unread && { backgroundColor: C.green }]} />
            <View style={{ flex: 1, gap: 2 }}>
              <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                <Text style={[s.who, m.unread && s.bold]} numberOfLines={1}>{m.who}</Text>
                {m.attachment ? <Ionicons name="attach" size={16} color={C.muted} /> : null}
                <Text style={s.small}>{dayKey(m.date) === today ? time(m.date) : pronoteShortDate(dayKey(m.date))}</Text>
              </View>
              <Text style={[s.subject, m.unread && s.bold]} numberOfLines={1}>{m.subject}</Text>
              <Text style={s.small} numberOfLines={1}>{m.excerpt}</Text>
            </View>
          </Pressable>
        )}
      />
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header
        title="Webmail"
        underTabBar
        right={<RefreshBtn busy={loading} onPress={() => void fetchPage(0)} />}
      />
      {wide ? (
        <View style={{ flex: 1, flexDirection: 'row' }}>
          {inbox}
          <View style={{ flex: 1 }}>
            {selected
              ? <MailReader key={selected} id={selected} onRead={markRead} onDeleted={deleted} />
              : <Empty icon="mail-open-outline" text={list.length ? 'Choisis un message dans la liste.' : ''} />}
          </View>
        </View>
      ) : inbox}
      <Fab icon="add" label="Nouveau message" onPress={() => router.push('/mail/ecrire')} />
    </View>
  );
}

export default function MailScreen() {
  const [logged, setLogged] = useState(() => mailAccount() !== '');
  const [notice, setNotice] = useState('');
  const onLogout = useCallback((n: string) => {
    setNotice(n);
    setLogged(false);
  }, []);
  return logged ? <Inbox onLogout={onLogout} /> : <Login notice={notice} onDone={() => setLogged(true)} />;
}

const useStyles = makeStyles((C) => ({
  side: { width: 400, borderRightWidth: StyleSheet.hairlineWidth, borderRightColor: C.line },
  accountBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: C.tabBg,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.line,
  },
  accountEmail: { flex: 1, fontSize: 12.5, color: C.muted },
  logoutPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: C.red,
  },
  logoutText: { fontSize: 12, fontWeight: '600', color: C.red },
  infoBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: C.infoBg,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  infoBannerText: { flex: 1, color: C.infoText, fontSize: 13.5, lineHeight: 19 },
  filterBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 9,
    backgroundColor: C.tabBg,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.line,
  },
  searchWrap: {
    flex: 1,
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.tealBorder,
    borderRadius: 6,
    paddingHorizontal: 10,
    height: 36,
    justifyContent: 'center',
  },
  searchInput: { color: C.text, fontSize: 14, paddingVertical: 0 },
  unreadToggle: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingVertical: 4 },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 4,
    borderWidth: 1.6,
    borderColor: C.muted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxOn: { backgroundColor: C.chipOnBg, borderColor: C.chipOnBg },
  unreadText: { color: C.text, fontSize: 13.5 },
  searchCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: C.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  error: { color: C.red, backgroundColor: C.redSoft, paddingHorizontal: 14, paddingVertical: 10 },
  row: { flexDirection: 'row', gap: 10, padding: 13, backgroundColor: C.card, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.line },
  dot: { width: 8, height: 8, borderRadius: 4, marginTop: 6 },
  who: { flex: 1, fontSize: 15, color: C.text },
  subject: { fontSize: 14, color: C.text },
  bold: { fontWeight: '700' },
  small: { fontSize: 12, color: C.muted },
}));
