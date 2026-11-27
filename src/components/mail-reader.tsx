import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';

import { alert } from '@/lib/alert';
import { dayKey, longDay, time } from '@/lib/dates';
import { page } from '@/lib/layout';
import { readMail, trashMail } from '@/lib/mail';
import { openAttachment } from '@/lib/open-file';
import type { Attachment, Mail } from '@/lib/zimbra';
import { makeStyles, useTheme } from '@/theme';
import { Button } from './ui';

/**
 * Contenu d'un message : page à part sur téléphone, volet à droite de la liste sur ordinateur.
 * `onRead` doit rester la même fonction (useCallback) : sinon le message est rechargé.
 */
export function MailReader({ id, onDeleted, onRead }: { id: string; onDeleted: () => void; onRead?: () => void }) {
  const s = useStyles();
  const C = useTheme();
  const [mail, setMail] = useState<Mail | null>(null);
  const [error, setError] = useState('');
  const [opening, setOpening] = useState('');

  useEffect(() => {
    let live = true;
    readMail(id).then((m) => {
      if (!live) return;
      setMail(m);
      onRead?.();
    }, (e) => live && setError(`Mail : ${e.message}.`));
    return () => {
      live = false;
    };
  }, [id, onRead]);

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
    alert('Mettre à la corbeille ?', undefined, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Corbeille', style: 'destructive',
        onPress: () => void trashMail(id).then(onDeleted, (e) => setError(`Mail : ${e.message}.`)),
      },
    ]);

  return (
    <ScrollView contentContainerStyle={[{ padding: 16, gap: 16, paddingBottom: 48 }, page(820)]}>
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
      {error ? <Text style={{ color: C.red, fontSize: 14 }}>{error}</Text> : null}
    </ScrollView>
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
