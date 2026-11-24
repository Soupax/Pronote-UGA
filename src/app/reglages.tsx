import { useState } from 'react';
import { Platform, Switch, Text, View } from 'react-native';

import { FormScreen, goBack } from '@/components/form-screen';
import { Button, Field } from '@/components/ui';
import { syncReminders } from '@/lib/notifications';
import { useStore } from '@/store';
import { C } from '@/theme';

const valid = (u: string) => !u || /^https:\/\/\S+$/.test(u);

export default function SettingsScreen() {
  const { settings, adeUrl, moodleUrl, homework, set, setUrls } = useStore();
  const [name, setName] = useState(settings.name);
  const [group, setGroup] = useState(settings.group);
  const [ade, setAde] = useState(adeUrl);
  const [moodle, setMoodle] = useState(moodleUrl);
  const [error, setError] = useState('');

  const toggle = async (on: boolean) => {
    setError('');
    if (on && !(await syncReminders(homework, true))) {
      setError("Rappels indisponibles : autorise les notifications pour l'app, puis réessaie.");
      return;
    }
    set('settings', (p) => ({ ...p, reminders: on }));
  };

  const submit = () => {
    const a = ade.trim(), m = moodle.trim();
    if (!valid(a) || !valid(m)) return setError('Les liens doivent commencer par https://');
    set('settings', (p) => ({ ...p, name: name.trim(), group: group.trim() }));
    setUrls(a, m);
    goBack();
  };

  return (
    <FormScreen title="Réglages" error={error}>
      <Field label="Nom affiché" value={name} onChangeText={setName} />
      <Field label="Formation et groupe" value={group} onChangeText={setGroup} />
      <Field label="Lien iCal de l'emploi du temps (ADE)" value={ade} onChangeText={setAde} autoCapitalize="none" autoCorrect={false} keyboardType="url" />
      <Field label="Lien iCal Moodle (Calendrier → Exporter)" value={moodle} onChangeText={setMoodle} autoCapitalize="none" autoCorrect={false} keyboardType="url" secureTextEntry placeholder="https://cours.univ-grenoble-alpes.fr/calendar/…" />
      {Platform.OS !== 'web' ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Text style={{ flex: 1, color: C.text, fontSize: 15 }}>Rappel la veille à 18 h pour les devoirs non faits</Text>
          <Switch accessibilityLabel="Rappels" value={settings.reminders} onValueChange={toggle} trackColor={{ true: C.green }} />
        </View>
      ) : null}
      <Button label="Enregistrer" onPress={submit} />
      <Text style={{ color: C.muted, fontSize: 13 }}>Tout reste sur ce téléphone : désinstaller l’app efface les devoirs, les notes et l’historique des cours.</Text>
    </FormScreen>
  );
}
