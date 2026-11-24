import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, Text, View } from 'react-native';

import { FormScreen, useGoBack } from '@/components/form-screen';
import { Button } from '@/components/ui';
import { dayKey, longDay, time } from '@/lib/dates';
import { readMail, trashMail } from '@/lib/mail';
import { openAttachment } from '@/lib/open-file';
import type { Attachment, Mail } from '@/lib/zimbra';
import { makeStyles, useTheme } from '@/theme';

export default function MailView() {
  const s = useStyles();
  const goBack = useGoBack();
  const C = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [mail, setMail] = useState<Mail | null>(null);
  const [error, setError] = useState('');
  const [opening, setOpening] = useState('');

  useEffect(() => {
    let live = true;
    readMail(id).then((m) => live && setMail(m), (e) => live && setError(`Mail : ${e.message}.`));
    return () => {
      live = false;
    };
  }, [id]);

  const open = async (a: Attachment) => {
    if (opening) return;
    setOpening(a.part);
    setError('');
    try {
      await openAttachment(id, a);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Ouverture impossible.');
    }
    setOpening('');
  };

  const trash = () =>
    Alert.alert('Mettre à la corbeille ?', undefined, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Corbeille', style: 'destructive',
        onPress: () => void trashMail(id).then(goBack, (e) => setError(`Mail : ${e.message}.`)),
      },
    ]);

  return (
    <FormScreen title="Message" error={error}>
      {mail ? (
        <>
          <Text style={s.subject} selectable>{mail.subject}</Text>
          <View style={{ gap: 3 }}>
            <Text style={s.from} selectable>{mail.from?.p ? `${mail.from.p} <${mail.from.a}>` : mail.from?.a ?? '(inconnu)'}</Text>
            <Text style={s.small} selectable>À : {mail.to.map((x) => x.p || x.a).join(', ')}</Text>
            <Text style={s.small}>{longDay(dayKey(mail.date))} à {time(mail.date)}</Text>
          </View>
          {mail.attachments.map((a) => (
            <Pressable key={a.part} accessibilityRole="button" onPress={() => open(a)} style={s.file}>
              {opening === a.part ? <ActivityIndicator size="small" color={C.green} /> : <Ionicons name="attach" size={20} color={C.green} />}
              <Text style={{ flex: 1, color: C.text }}>{a.filename}</Text>
            </Pressable>
          ))}
          <View style={s.body}><Text style={s.text} selectable dataDetectorType="link">{mail.text}</Text></View>
          <Button label="Répondre" onPress={() => router.push({ pathname: '/mail/ecrire', params: { reply: id } })} />
          <Button kind="danger" label="Mettre à la corbeille" onPress={trash} />
        </>
      ) : error ? null : <ActivityIndicator size="large" color={C.green} />}
    </FormScreen>
  );
}

const useStyles = makeStyles((C) => ({
  subject: { fontSize: 19, fontWeight: '700', color: C.text },
  from: { fontSize: 14, fontWeight: '600', color: C.text },
  small: { fontSize: 13, color: C.muted },
  file: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 46, paddingHorizontal: 12, backgroundColor: C.card, borderRadius: 8, borderWidth: 1, borderColor: C.line },
  body: { backgroundColor: C.card, borderRadius: 10, padding: 14 },
  text: { fontSize: 15, lineHeight: 22, color: C.text },
}));
