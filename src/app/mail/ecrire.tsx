import { Ionicons } from '@expo/vector-icons';
import { getDocumentAsync } from 'expo-document-picker';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Text, View } from 'react-native';

import { FormScreen, useGoBack } from '@/components/form-screen';
import { Button, Field, IconBtn } from '@/components/ui';
import { dayKey, shortDay } from '@/lib/dates';
import { mailAccount, readMail, sendMail } from '@/lib/mail';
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
    readMail(reply).then((m) => {
      if (!live) return;
      setOrigin(m);
      // Réponse à un message envoyé : au destinataire, pas à soi-même.
      const mine = m.from?.a.toLowerCase() === mailAccount();
      setTo(mine ? m.to.map((x) => x.a).join(', ') : m.replyTo?.a ?? m.from?.a ?? '');
      setSubject(/^re\s*:/i.test(m.subject) ? m.subject : `Re: ${m.subject}`);
      const quote = m.text.split('\n').map((l) => `> ${l}`).join('\n');
      setText(`\n\nLe ${shortDay(dayKey(m.date))}, ${m.from?.p || m.from?.a || ''} a écrit :\n${quote}`);
    }, (e) => live && setError(`Mail : ${e.message}.`));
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
      await sendMail({ to: list, subject: subject.trim(), text, aids, reply: origin ? { id: origin.id, mid: origin.mid } : undefined });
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
        </>
      )}
    </FormScreen>
  );
}

const useStyles = makeStyles((C) => ({
  file: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 12, backgroundColor: C.card, borderRadius: 8, borderWidth: 1, borderColor: C.line },
}));
