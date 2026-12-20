import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, Text, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { FormScreen, useGoBack } from '@/components/form-screen';
import { Button, Card, Field, Segments, Toggle } from '@/components/ui';
import { alert } from '@/lib/alert';
import { deleteAvatar, pickAvatar } from '@/lib/avatar';
import { purgeCache } from '@/lib/cache';
import { desktop, thisDevice, type DesktopSettings } from '@/lib/desktop';
import { adeId as parseId } from '@/lib/ical';
import { canNotifyMail, mailNotifyOn, setMailNotify } from '@/lib/mail-watch';
import { isRevoked, TOKENS_PAGE } from '@/lib/moodle';
import { syncReminders } from '@/lib/notifications';
import { onResume } from '@/lib/resume';
import type { Theme } from '@/lib/types';
import { useStore } from '@/store';
import { useTheme } from '@/theme';

const THEMES: { value: Theme; label: string }[] = [
  { value: 'auto', label: 'Auto' },
  { value: 'light', label: 'Clair' },
  { value: 'dark', label: 'Sombre' },
];

const inner = { padding: 13, gap: 13 } as const;

function MoodleCard() {
  const C = useTheme();
  const { moodleToken, disconnectMoodle } = useStore();
  const [status, setStatus] = useState('');
  const waiting = useRef(false); // page de révocation ouverte

  const openPage = async () => {
    waiting.current = true;
    try {
      await WebBrowser.openBrowserAsync(TOKENS_PAGE);
    } catch {
      waiting.current = false;
      setStatus('Impossible d’ouvrir la page Moodle.');
    }
  };

  // Au retour de la page Moodle, l'app vérifie seule que la clé est bien révoquée.
  useEffect(() => onResume(async () => {
    if (!waiting.current) return;
    waiting.current = false;
    setStatus('Vérification auprès de Moodle…');
    try {
      if (await isRevoked(moodleToken)) {
        setStatus('');
        disconnectMoodle();
        alert('C’est fait', 'Moodle confirme que l’accès est révoqué. Tu es déconnecté.');
        return;
      }
      setStatus('');
      alert('Accès toujours actif', 'La clé n’a pas été réinitialisée sur Moodle.', [
        { text: 'Plus tard', style: 'cancel' },
        { text: 'Rouvrir Moodle', onPress: () => void openPage() },
      ]);
    } catch {
      setStatus('Vérification impossible. Réessaie avec une connexion.');
    }
  }), [moodleToken, disconnectMoodle]);

  const logout = () =>
    alert(
      'Se déconnecter de Moodle ?',
      'Pour couper aussi l’accès côté Moodle, choisis « Révoquer » : sur la page qui s’ouvre, réinitialise la clé du service mobile, puis reviens ici. L’app Moodle officielle devra sans doute se reconnecter.',
      [
        { text: 'Annuler', style: 'cancel' },
        { text: 'Révoquer', onPress: () => void openPage() },
        { text: 'Déconnecter', style: 'destructive', onPress: disconnectMoodle },
      ],
    );

  return (
    <Card title="Moodle" icon="school-outline">
      <View style={inner}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
          <Ionicons name={moodleToken ? 'checkmark-circle' : 'ellipse-outline'} size={20} color={moodleToken ? C.green : C.muted} />
          <Text style={{ color: C.text, fontSize: 15 }}>{moodleToken ? 'Connecté' : 'Non connecté'}</Text>
        </View>
        {status ? <Text style={{ color: C.muted }}>{status}</Text> : null}
        {moodleToken
          ? <Button kind="danger" label="Se déconnecter" onPress={logout} />
          : <Button kind="plain" label="Se connecter" onPress={() => router.push('/moodle')} />}
      </View>
    </Card>
  );
}

export default function SettingsScreen() {
  const C = useTheme();
  const { settings, adeId, avatar, homework, set, connectAde } = useStore();
  const goBack = useGoBack();
  const [name, setName] = useState(settings.name);
  const [lastName, setLastName] = useState(settings.lastName);
  const [group, setGroup] = useState(settings.group);
  const [ade, setAde] = useState(adeId);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [cleared, setCleared] = useState(false);

  // Relu à chaque retour sur l'écran : la connexion au webmail a pu changer.
  const [mail, setMail] = useState(() => ({ able: canNotifyMail(), on: mailNotifyOn() }));
  const readMailState = useCallback(() => setMail({ able: canNotifyMail(), on: mailNotifyOn() }), []);
  useFocusEffect(readMailState);

  // Ordinateur : arrière-plan et lancement avec la session.
  const [pc, setPc] = useState<DesktopSettings | null>(null);
  useEffect(() => {
    desktop?.getSettings().then(setPc, () => {});
  }, []);
  const changePc = (patch: Partial<Pick<DesktopSettings, 'background' | 'autostart'>>) => {
    setPc((p) => (p ? { ...p, ...patch } : p));
    desktop?.setSettings(patch).then(setPc, () => setError('Réglage impossible à enregistrer.'));
  };
  /** Les notifications n'arrivent que si l'app tourne : elle reste donc en arrière-plan. */
  const keepRunning = () => {
    if (desktop && pc && !pc.background) changePc({ background: true });
  };

  const toggleMail = async (on: boolean) => {
    setError('');
    setMail((m) => ({ ...m, on }));
    try {
      const why = await setMailNotify(on);
      setError(why);
      if (on && !why) keepRunning();
    } catch {
      setError(`Notifications mail indisponibles sur ${thisDevice}.`);
    }
    readMailState();
  };

  const toggle = async (on: boolean) => {
    setError('');
    if (on && !(await syncReminders(homework, true))) {
      setError("Rappels indisponibles : autorise les notifications pour l'app, puis réessaie.");
      return;
    }
    set('settings', (p) => ({ ...p, reminders: on }));
    if (on) keepRunning();
  };

  const changeAvatar = async () => {
    setError('');
    try {
      const uri = await pickAvatar();
      if (uri) set('avatar', () => uri);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Impossible de changer la photo de profil.');
    }
  };

  const clearAvatar = () => {
    deleteAvatar();
    set('avatar', () => '');
  };

  const submit = async () => {
    if (busy) return;
    if (!name.trim() || !lastName.trim()) return setError('Entre ton prénom et ton nom.');
    const id = parseId(ade);
    if (!id) return setError('Identifiant d’emploi du temps invalide.');
    setError('');
    setBusy(true);
    try {
      if (id !== adeId) await connectAde(id);
      // Changer d'emploi du temps met aussi à jour le groupe, sauf s'il vient d'être modifié ici.
      set('settings', (p) => ({
        ...p, name: name.trim(), lastName: lastName.trim(), group: group === settings.group ? p.group : group.trim(),
      }));
      goBack();
    } catch (e) {
      setError(`Emploi du temps : ${e instanceof Error ? e.message : 'erreur'}.`);
      setBusy(false);
    }
  };

  return (
    <FormScreen title="Réglages" error={error}>
      <Card title="Apparence" icon="contrast-outline">
        <View style={inner}>
          <Segments<Theme> value={settings.theme} onChange={(theme) => set('settings', (p) => ({ ...p, theme }))}
            options={THEMES} />
        </View>
      </Card>
      <Card title="Profil" icon="person-outline">
        <View style={inner}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <Avatar size={64} borderWidth={2} />
            <View style={{ flex: 1, gap: 8 }}>
              <Button kind="plain" label={avatar ? 'Changer la photo' : 'Choisir une photo de profil'} onPress={() => void changeAvatar()} />
              {avatar ? <Button kind="danger" label="Retirer la photo" onPress={clearAvatar} /> : null}
            </View>
          </View>
          <Field label="Prénom" value={name} onChangeText={setName} autoCapitalize="words" />
          <Field label="Nom" value={lastName} onChangeText={setLastName} autoCapitalize="words" />
          <Field label="Formation et groupe" value={group} onChangeText={setGroup} />
          <Field label="Identifiant de l’emploi du temps" value={ade} onChangeText={setAde} autoCapitalize="none" autoCorrect={false} />
          <Button label={busy ? 'Vérification…' : 'Enregistrer'} onPress={submit} />
        </View>
      </Card>
      <MoodleCard />
      {Platform.OS !== 'web' || desktop ? (
        <Card title="Notifications" icon="notifications-outline">
          <View style={[inner, { flexDirection: 'row', alignItems: 'center' }]}>
            <Text style={{ flex: 1, color: C.text, fontSize: 15 }}>Devoirs non faits, la veille à 18 h</Text>
            <Toggle label="Rappels" value={settings.reminders} onChange={toggle} />
          </View>
          <View style={[inner, { flexDirection: 'row', alignItems: 'center', paddingTop: 0 }]}>
            <View style={{ flex: 1, gap: 3, opacity: mail.able ? 1 : 0.5 }}>
              <Text style={{ color: C.text, fontSize: 15 }}>Nouveaux mails</Text>
              <Text style={{ color: C.muted, fontSize: 13 }}>
                {!mail.able ? 'Connecte-toi au webmail avec « Rester connecté »'
                  : desktop ? 'Vérifiés toutes les 15 minutes, tant que l’app est ouverte'
                  : 'Vérifiés toutes les 15 minutes environ, selon Android'}
              </Text>
            </View>
            <Toggle label="Nouveaux mails" disabled={!mail.able} value={mail.able && mail.on} onChange={toggleMail} />
          </View>
        </Card>
      ) : null}
      {desktop && pc ? (
        <Card title="Ordinateur" icon="desktop-outline">
          <View style={[inner, { flexDirection: 'row', alignItems: 'center' }]}>
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={{ color: C.text, fontSize: 15 }}>Continuer en arrière-plan</Text>
              <Text style={{ color: C.muted, fontSize: 13 }}>
                Fermer la fenêtre garde l’app près de l’horloge, pour les notifications. Pour quitter : clic droit sur son icône, ou Ctrl+Q.
              </Text>
            </View>
            <Toggle label="Continuer en arrière-plan" value={pc.background} onChange={(background) => changePc({ background })} />
          </View>
          {pc.autostartAvailable ? (
            <View style={[inner, { flexDirection: 'row', alignItems: 'center', paddingTop: 0 }]}>
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={{ color: C.text, fontSize: 15 }}>Lancer à l’ouverture de session</Text>
                <Text style={{ color: C.muted, fontSize: 13 }}>L’app démarre réduite, sans ouvrir sa fenêtre.</Text>
              </View>
              <Toggle label="Lancer à l’ouverture de session" value={pc.autostart} onChange={(autostart) => changePc({ autostart })} />
            </View>
          ) : null}
          {!desktop.secret.encrypted ? (
            <View style={[inner, { paddingTop: 0 }]}>
              <Text style={{ color: C.red, fontSize: 13 }}>
                Aucun trousseau sécurisé (KWallet ou GNOME Keyring) : les connexions Moodle et webmail sont oubliées à la fermeture.
              </Text>
            </View>
          ) : null}
          <View style={[inner, { paddingTop: 0 }]}>
            <Text style={{ color: C.muted, fontSize: 12 }}>Version {desktop.version} · F5 actualise · Ctrl + et Ctrl − changent la taille du texte</Text>
          </View>
        </Card>
      ) : null}
      <Card title="Stockage" icon="folder-outline">
        <View style={inner}>
          <Text style={{ color: C.muted, fontSize: 13 }}>
            {!desktop ? 'Désinstaller l’app efface les devoirs, les notes et l’historique des cours.'
              : desktop.platform === 'win32' ? 'Désinstaller l’app efface les devoirs, les notes, l’historique des cours et les connexions.'
              : 'Les devoirs, les notes et l’historique des cours sont dans ~/.config/Pronote UGA ; supprimer l’AppImage ne les efface pas.'}
          </Text>
          <Button kind="plain" label={cleared ? 'Fichiers temporaires effacés' : 'Effacer les fichiers temporaires'} onPress={() => { purgeCache(); setCleared(true); }} />
        </View>
      </Card>
    </FormScreen>
  );
}
