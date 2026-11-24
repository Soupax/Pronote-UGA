import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, AppState, Platform, Switch, Text, View } from 'react-native';

import { FormScreen, useGoBack } from '@/components/form-screen';
import { Button, Card, Field, Segments } from '@/components/ui';
import { purgeCache } from '@/lib/cache';
import { adeId as parseId } from '@/lib/ical';
import { canNotifyMail, mailNotifyOn, setMailNotify } from '@/lib/mail-watch';
import { isRevoked, TOKENS_PAGE } from '@/lib/moodle';
import { syncReminders } from '@/lib/notifications';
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

  // Au retour de la page Moodle, l'app vérifie seule que la clé est bien révoquée.
  useEffect(() => {
    const sub = AppState.addEventListener('change', async (s) => {
      if (s !== 'active' || !waiting.current) return;
      waiting.current = false;
      setStatus('Vérification auprès de Moodle…');
      try {
        if (await isRevoked(moodleToken)) {
          setStatus('');
          disconnectMoodle();
          Alert.alert('C’est fait', 'Moodle confirme que l’accès est révoqué. Tu es déconnecté.');
          return;
        }
        setStatus('');
        Alert.alert('Accès toujours actif', 'La clé n’a pas été réinitialisée sur Moodle.', [
          { text: 'Plus tard', style: 'cancel' },
          { text: 'Rouvrir Moodle', onPress: () => void openPage() },
        ]);
      } catch {
        setStatus('Vérification impossible. Réessaie avec une connexion.');
      }
    });
    return () => sub.remove();
  }, [moodleToken, disconnectMoodle]);

  const openPage = async () => {
    waiting.current = true;
    try {
      await WebBrowser.openBrowserAsync(TOKENS_PAGE);
    } catch {
      waiting.current = false;
      setStatus('Impossible d’ouvrir la page Moodle.');
    }
  };

  const logout = () =>
    Alert.alert(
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
  const { settings, adeId, homework, set, connectAde } = useStore();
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

  const toggleMail = async (on: boolean) => {
    setError('');
    setMail((m) => ({ ...m, on }));
    try {
      setError(await setMailNotify(on));
    } catch {
      setError('Notifications mail indisponibles sur ce téléphone.');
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
          <Field label="Prénom" value={name} onChangeText={setName} autoCapitalize="words" />
          <Field label="Nom" value={lastName} onChangeText={setLastName} autoCapitalize="words" />
          <Field label="Formation et groupe" value={group} onChangeText={setGroup} />
          <Field label="Identifiant de l’emploi du temps" value={ade} onChangeText={setAde} autoCapitalize="none" autoCorrect={false} />
          <Button label={busy ? 'Vérification…' : 'Enregistrer'} onPress={submit} />
        </View>
      </Card>
      <MoodleCard />
      {Platform.OS !== 'web' ? (
        <Card title="Notifications" icon="notifications-outline">
          <View style={[inner, { flexDirection: 'row', alignItems: 'center' }]}>
            <Text style={{ flex: 1, color: C.text, fontSize: 15 }}>Devoirs non faits, la veille à 18 h</Text>
            <Switch accessibilityLabel="Rappels" value={settings.reminders} onValueChange={toggle} trackColor={{ true: C.green }} />
          </View>
          <View style={[inner, { flexDirection: 'row', alignItems: 'center', paddingTop: 0 }]}>
            <View style={{ flex: 1, gap: 3, opacity: mail.able ? 1 : 0.5 }}>
              <Text style={{ color: C.text, fontSize: 15 }}>Nouveaux mails</Text>
              <Text style={{ color: C.muted, fontSize: 13 }}>
                {mail.able ? 'Vérifiés toutes les 15 minutes environ, selon Android' : 'Connecte-toi au webmail avec « Rester connecté »'}
              </Text>
            </View>
            <Switch accessibilityLabel="Nouveaux mails" disabled={!mail.able} value={mail.able && mail.on} onValueChange={toggleMail} trackColor={{ true: C.green }} />
          </View>
        </Card>
      ) : null}
      <Card title="Stockage" icon="folder-outline">
        <View style={inner}>
          <Text style={{ color: C.muted, fontSize: 13 }}>Désinstaller l’app efface les devoirs, les notes et l’historique des cours.</Text>
          <Button kind="plain" label={cleared ? 'Fichiers temporaires effacés' : 'Effacer les fichiers temporaires'} onPress={() => { purgeCache(); setCleared(true); }} />
        </View>
      </Card>
    </FormScreen>
  );
}
