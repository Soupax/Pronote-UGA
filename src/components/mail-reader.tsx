import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';

import { alert } from '@/lib/alert';
import { dayKey, longDay, time } from '@/lib/dates';
import { page } from '@/lib/layout';
import { displayMailHtml, readMail, resolveInlineImages, trashMail } from '@/lib/mail';
import { openAttachment } from '@/lib/open-file';
import type { Attachment, Mail } from '@/lib/zimbra';
import { makeStyles, useTheme } from '@/theme';
import { MailBody } from './mail-body';
import { Button } from './ui';

/**
 * Contenu d'un message : page à part sur téléphone, volet à droite de la liste sur ordinateur.
 * Les callbacks reçoivent l'id du message : ils restent stables et ne rechargent pas le lecteur.
 */
export function MailReader({ id, onDeleted, onRead }: { id: string; onDeleted: (id: string) => void; onRead?: (id: string) => void }) {
  const s = useStyles();
  const C = useTheme();
  const [mail, setMail] = useState<Mail | null>(null);
  const [html, setHtml] = useState<string | null>(null); // null : images inline pas encore résolues
  const [error, setError] = useState('');
  const [opening, setOpening] = useState('');

  useEffect(() => {
    let live = true;
    setMail(null);
    setHtml(null);
    setError('');

    const load = async () => {
      try {
        const m = await readMail(id);
        if (!live) return;
        setMail(m);
        onRead?.(id);
        // Une image cassée ne doit pas laisser le lecteur sur un spinner.
        const resolved = await resolveInlineImages(m).catch(() => displayMailHtml(m));
        if (live) setHtml(resolved);
      } catch (e) {
        if (live) setError(`Mail : ${e instanceof Error ? e.message : 'Chargement impossible'}.`);
      }
    };
    void load();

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
        onPress: () => void trashMail(id).then(() => onDeleted(id), (e) => setError(`Mail : ${e.message}.`)),
      },
    ]);

  return (
    <ScrollView
      style={{ flex: 1 }}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[{ padding: 16, gap: 16, paddingBottom: 48 }, page(820)]}
    >
      {mail ? (
        <>
          <Text style={s.subject} selectable>{mail.subject}</Text>
          <View style={{ gap: 3 }}>
            <Text style={s.from} selectable>{mail.from?.p ? `${mail.from.p} <${mail.from.a}>` : mail.from?.a ?? '(inconnu)'}</Text>
            <Text style={s.small} selectable>À : {mail.to.map((x) => x.p || x.a).join(', ')}</Text>
            <Text style={s.small}>{longDay(dayKey(mail.date))} à {time(mail.date)}</Text>
          </View>
          {/* Actions en haut, sur une ligne, comme le reste de l'app */}
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <Button label="Répondre" onPress={() => router.push({ pathname: '/mail/ecrire', params: { reply: id } })} />
            </View>
            <View style={{ flex: 1 }}>
              <Button kind="danger" label="Corbeille" onPress={trash} />
            </View>
          </View>
          {mail.attachments.map((a) => (
            <Pressable key={a.part} accessibilityRole="button" onPress={() => open(a)} style={s.file}>
              {opening === a.part ? <ActivityIndicator size="small" color={C.green} /> : <Ionicons name="attach" size={20} color={C.green} />}
              <Text style={{ flex: 1, color: C.text }}>{a.filename}</Text>
            </Pressable>
          ))}
          {html === null
            ? <ActivityIndicator size="large" color={C.green} />
            : <MailBody html={html} text={mail.text} />}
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
}));
