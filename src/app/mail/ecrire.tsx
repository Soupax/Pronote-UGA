import { Ionicons } from '@expo/vector-icons';
import { getDocumentAsync } from 'expo-document-picker';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Text, View } from 'react-native';

import { FormScreen, useGoBack } from '@/components/form-screen';
import { MailBody } from '@/components/mail-body';
import { Button, Field, IconBtn } from '@/components/ui';
import { dayKey, shortDay } from '@/lib/dates';
import { displayMailHtml, mailAccount, readMail, resolveInlineImages, sendMail } from '@/lib/mail';
import { buildReplyHtml, buildReplyText } from '@/lib/mail-reply';
import { uploadFile, type PickedFile } from '@/lib/upload';
import { parseRecipients, type Mail } from '@/lib/zimbra';
import { makeStyles, useTheme } from '@/theme';

const size = (n?: number) =>
  n === undefined ? '' : n < 1e6 ? `${Math.max(1, Math.round(n / 1000))} Ko` : `${(n / 1e6).toFixed(1).replace('.', ',')} Mo`;

export default function Compose() {
  const s = useStyles();
  const goBack = useGoBack();
  const C = useTheme();
  const { reply } = useLocalSearchParams<{ reply?: string }>();
  const [origin, setOrigin] = useState<Mail | null>(null);
  const [originHtml, setOriginHtml] = useState<string | null>(null); // null : images inline pas encore résolues
  const [to, setTo] = useState('');
  const [subject, setSubject] = useState('');
  const [text, setText] = useState('');
  const [files, setFiles] = useState<PickedFile[]>([]);
  const [step, setStep] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const sending = useRef(false); // un double appui ne doit pas envoyer deux fois

  useEffect(() => {
    if (!reply) return;
    let live = true;
    setOrigin(null);
    setOriginHtml(null);
    setError('');

    const load = async () => {
      try {
        const m = await readMail(reply);
        if (!live) return;
        setOrigin(m);
        // Réponse à un message envoyé : au destinataire, pas à soi-même.
        const mine = m.from?.a.toLowerCase() === mailAccount();
        setTo(mine ? m.to.map((x) => x.a).join(', ') : m.replyTo?.a ?? m.from?.a ?? '');
        setSubject(/^re\s*:/i.test(m.subject) ? m.subject : `Re: ${m.subject}`);
        setText('');
        // Même rendu que la lecture : HTML assaini et images inline, sans JavaScript.
        const resolved = await resolveInlineImages(m).catch(() => displayMailHtml(m));
        if (live) setOriginHtml(resolved);
      } catch (e) {
        if (live) setError(`Mail : ${e instanceof Error ? e.message : 'Chargement impossible'}.`);
      }
    };
    void load();

    return () => {
      live = false;
    };
  }, [reply]);

  const pick = async () => {
    if (sending.current) return;
    try {
      // Android : on lit le fichier d'origine, car Expo Go refuse l'accès à la copie du sélecteur.
      const r = await getDocumentAsync({ multiple: true, copyToCacheDirectory: Platform.OS !== 'android' });
      if (r.canceled) return;
      setFiles((old) => [...old, ...r.assets.filter((a) => !old.some((o) => o.uri === a.uri))]);
    } catch {
      setError('Impossible de choisir un fichier.');
    }
  };

  const submit = async () => {
    if (sending.current) return;
    const list = parseRecipients(to);
    if (!list) return setError('Vérifie les adresses des destinataires.');
    if (!text.trim()) return setError('Le message est vide.');
    sending.current = true;
    setBusy(true);
    setError('');
    // Les fichiers d'abord : si l'un échoue, rien n'est envoyé.
    const aids: string[] = [];
    try {
      for (const f of files) {
        setStep(`Fichier ${aids.length + 1}/${files.length}…`);
        aids.push(await uploadFile(f));
      }
    } catch (e) {
      setError(`Message non envoyé, pièce jointe « ${files[aids.length]?.name} » : ${e instanceof Error ? e.message : 'erreur'}.`);
      setStep('');
      setBusy(false);
      sending.current = false;
      return;
    }
    setStep('');
    try {
      const html = origin?.html ? buildReplyHtml(text, origin) : '';
      await sendMail({
        to: list,
        subject: subject.trim(),
        text: origin ? buildReplyText(text, origin) : text,
        ...(html ? { html, inline: origin?.inline } : {}),
        aids,
        reply: origin ? { id: origin.id, mid: origin.mid } : undefined,
      });
      goBack();
    } catch (e) {
      setError(`Envoi non confirmé : ${e instanceof Error ? e.message : 'erreur'}. Vérifie « Envoyés » avant de réessayer.`);
      setBusy(false);
      sending.current = false;
    }
  };

  return (
    <FormScreen title={reply ? 'Répondre' : 'Nouveau message'} error={error}>
      {reply && !origin && !error ? <ActivityIndicator size="large" color={C.green} /> : (
        <>
          <Field label="À" value={to} onChangeText={setTo} placeholder="adresse@exemple.fr, …" autoCapitalize="none" autoCorrect={false} keyboardType="email-address" />
          <Field label="Objet" value={subject} onChangeText={setSubject} />
          <Field label="Message" value={text} onChangeText={setText} multiline style={{ minHeight: 220, textAlignVertical: 'top' }} />
          {files.map((f) => (
            <View key={f.uri} style={s.file}>
              <Ionicons name="attach" size={20} color={C.green} />
              <Text style={{ flex: 1, color: C.text }} numberOfLines={1}>{f.name}</Text>
              <Text style={{ color: C.muted, fontSize: 12 }}>{size(f.size)}</Text>
              <IconBtn name="close" label={`Retirer ${f.name}`} color={C.muted}
                onPress={() => { if (!sending.current) setFiles((l) => l.filter((x) => x.uri !== f.uri)); }} />
            </View>
          ))}
          <Button kind="plain" label="Ajouter une pièce jointe" onPress={pick} />
          <Button label={busy ? step || 'Envoi…' : 'Envoyer'} onPress={submit} />
          {origin ? (
            <View style={s.origin}>
              <Text style={s.originTitle}>Message d’origine</Text>
              <Text style={s.originMeta} selectable>
                Le {shortDay(dayKey(origin.date))}, {origin.from?.p || origin.from?.a || ''} a écrit :
              </Text>
              {originHtml === null ? (
                <View style={s.originLoading}>
                  <ActivityIndicator size="small" color={C.green} />
                  <Text style={s.originMeta}>Chargement du message…</Text>
                </View>
              ) : <MailBody html={originHtml} text={origin.text} />}
            </View>
          ) : null}
        </>
      )}
    </FormScreen>
  );
}

const useStyles = makeStyles((C) => ({
  file: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 12, backgroundColor: C.card, borderRadius: 8, borderWidth: 1, borderColor: C.line },
  origin: { gap: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: C.line },
  originTitle: { fontSize: 14, fontWeight: '600', color: C.text },
  originMeta: { fontSize: 13, lineHeight: 19, color: C.muted },
  originLoading: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12 },
}));
