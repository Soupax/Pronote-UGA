import { Text, View } from 'react-native';
import { WebView } from 'react-native-webview';
import * as WebBrowser from 'expo-web-browser';

import { alert } from '@/lib/alert';
import { makeStyles, useTheme } from '@/theme';

/** Ouvre un lien du mail dans le navigateur externe (jamais dans la WebView). */
const openLink = (url: string) => {
  if (!/^(https?|mailto):/i.test(url)) return;
  void WebBrowser.openBrowserAsync(url).catch(() => alert('Page inaccessible', 'Aucun navigateur n’a pu l’ouvrir.'));
};

/**
 * Corps d'un mail sur mobile : la version HTML assainie est rendue dans une WebView
 * SANS JavaScript (aucun script du mail ne s'exécute), sans accès fichier, en navigation
 * incognito ; tout clic sur un lien part vers le navigateur externe. Les images distantes
 * se chargent automatiquement (choix assumé, voir AGENTS.md). `text` sert de repli quand
 * le mail n'a pas de version HTML.
 */
export function MailBody({ html, text }: { html: string; text: string }) {
  const s = useStyles();
  const C = useTheme();
  if (!html) {
    return (
      <View style={s.card}>
        <Text style={s.fallback} selectable>{text}</Text>
      </View>
    );
  }
  const page = `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width, initial-scale=1">`
    + `<style>body{margin:0;padding:12px;font-family:sans-serif;font-size:15px;line-height:1.5;color:${C.text};background:${C.card};}`
    + `img{max-width:100%;height:auto;}a{color:${C.green};}table{max-width:100%;}</style></head><body>${html}</body></html>`;
  return (
    <View style={s.card}>
      <WebView
        source={{ html: page }}
        style={s.web}
        javaScriptEnabled={false}
        domStorageEnabled={false}
        allowFileAccess={false}
        mixedContentMode="never"
        incognito
        originWhitelist={['*']}
        onShouldStartLoadWithRequest={(r) => {
          if (r.url === 'about:blank') return true; // chargement initial du HTML
          openLink(r.url); // clic sur un lien : navigateur externe, jamais dans la WebView
          return false;
        }}
      />
    </View>
  );
}

const useStyles = makeStyles((C) => ({
  card: { backgroundColor: C.card, borderRadius: 10, overflow: 'hidden' },
  web: { height: 520, backgroundColor: C.card },
  fallback: { fontSize: 15, lineHeight: 22, color: C.text, padding: 14 },
}));
