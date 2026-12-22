import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Text, View } from 'react-native';

import { FormScreen } from '@/components/form-screen';
import { makeStyles, useTheme } from '@/theme';

const MIT = `MIT License

Copyright (c) 2026 Alex SOUPA

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.`;

/** Écran Licence : mentions de l'app et texte complet de la licence MIT. */
export default function Licence() {
  const s = useStyles();
  const C = useTheme();
  return (
    <FormScreen title="Licence">
      <View style={s.hero}>
        <MaterialCommunityIcons name="scale-balance" size={44} color={C.green} />
        <Text style={s.appName}>Pronote UGA</Text>
        <Text style={s.muted}>Projet étudiant non officiel · IUT de Valence</Text>
      </View>

      <View style={s.card}>
        <Text style={s.label}>Conception et développement</Text>
        <Text style={s.value}>Alex SOUPA</Text>
        <Text style={s.label}>Fait avec</Text>
        <Text style={s.value}>Mistral Vibe · Mistral 5 Flash</Text>
        <Text style={s.label}>Licence</Text>
        <Text style={s.value}>MIT</Text>
      </View>

      <Text style={s.license} selectable>{MIT}</Text>
    </FormScreen>
  );
}

const useStyles = makeStyles((C) => ({
  hero: { alignItems: 'center', gap: 6, paddingVertical: 8 },
  appName: { fontSize: 22, fontWeight: '800', color: C.text, letterSpacing: 1 },
  muted: { fontSize: 13, color: C.muted },
  card: {
    backgroundColor: C.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.line,
    padding: 16,
    gap: 4,
  },
  label: { fontSize: 12, color: C.muted, textTransform: 'uppercase', letterSpacing: 0.6, marginTop: 8 },
  value: { fontSize: 16, fontWeight: '700', color: C.text },
  license: {
    fontSize: 12.5,
    lineHeight: 20,
    color: C.text,
    backgroundColor: C.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.line,
    padding: 16,
  },
}));
