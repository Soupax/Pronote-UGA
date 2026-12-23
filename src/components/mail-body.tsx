import { useEffect, useState, type JSX } from 'react';
import { Platform, Text, useWindowDimensions, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { WebView } from 'react-native-webview';
import * as WebBrowser from 'expo-web-browser';

import { alert } from '@/lib/alert';
import { makeStyles, useDark, useTheme } from '@/theme';

/** Ouvre un lien du mail dans le navigateur externe (jamais dans la WebView). */
const openLink = (url: string) => {
  if (!/^(https?|mailto):/i.test(url)) return;
  void WebBrowser.openBrowserAsync(url).catch(() => alert('Page inaccessible', 'Aucun navigateur n’a pu l’ouvrir.'));
};

/**
 * Hauteur d'une image d'après ses dimensions déclarées (attributs width/height ou style),
 * mise à l'échelle si elle dépasse la largeur du cadre (max-width:100%).
 */
function imageHeight(tag: string, maxW: number): number {
  const h = /height\s*=\s*"?(\d+)/i.exec(tag)?.[1];
  const w = /width\s*=\s*"?(\d+)/i.exec(tag)?.[1] ?? /width:\s*(\d+)px/i.exec(tag)?.[1];
  const natural = h ? Number(h) : w ? Math.round(Number(w) * 0.65) : 120;
  const declaredW = w ? Number(w) : maxW;
  return Math.round(natural * Math.min(1, maxW / Math.max(declaredW, 1)));
}

/**
 * Hauteur estimée du contenu HTML, sans jamais exécuter de JavaScript dans le rendu.
 * Calibrée sur des mails réels : lignes de texte + hauteur déclarée des images +
 * poids léger par ligne de tableau/bloc + paddings. La WebView est dimensionnée
 * pour laisser le ScrollView parent assurer tout le défilement.
 */
function estimateHeight(html: string, width: number): number {
  const maxW = Math.max(200, width - 56);
  const text = html
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&[a-z#0-9]+;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const charsPerLine = Math.max(18, Math.floor(maxW / 7.5));
  const textLines = Math.ceil(text.length / charsPerLine);
  const blocks = (html.match(/<(p|br|li|h[1-6]|blockquote|hr)\b/gi) ?? []).length;
  const rows = (html.match(/<tr\b/gi) ?? []).length;
  const images = [...html.matchAll(/<img\b[^>]*>/gi)].reduce((sum, m) => sum + imageHeight(m[0], maxW), 0);
  const raw = textLines * 22 + blocks * 10 + rows * 8 + images + 60;
  // Pas de plafond : une hauteur trop courte couperait le mail puisque la
  // WebView ne défile plus et que le ScrollView parent ne peut pas la rattraper.
  return Math.max(240, Math.round(raw * 1.05));
}

/**
 * Corps d'un mail sur mobile : la version HTML assainie est rendue dans une WebView
 * SANS JavaScript (aucun script du mail ne s'exécute), sans accès fichier, en navigation
 * incognito ; tout clic sur un lien part vers le navigateur externe. Les images (distantes
 * ou inline résolues en data:) se chargent automatiquement (choix assumé, voir AGENTS.md).
 *
 * Thème sombre : « mode lecture » — les couleurs du mail sont forcées lisibles
 * (texte clair, fonds transparents laissant voir la carte sombre, liens accentués,
 * images naturelles). L'inversion naive type Gmail laisse les gris moyens illisibles ;
 * ici la lisibilité est garantie pour tous les mails. Aucun JavaScript n'est activé.
 *
 * Défilement : sur Android, une petite hauteur initiale laisse la mesure native
 * (scripts/patch-webview.js) lire le document au lieu de renvoyer la hauteur du cadre,
 * puis onScroll ajuste la hauteur au contenu réel. L'estimation reste le repli si aucune
 * mesure n'arrive et initialise iOS. Le ScrollView parent assure tout le défilement ;
 * la WebView ne défile pas elle-même. `text` sert de repli sans version HTML.
 */
export function MailBody({ html, text }: { html: string; text: string }): JSX.Element {
  const s = useStyles();
  const C = useTheme();
  const dark = useDark();
  const { width } = useWindowDimensions();
  const estimatedHeight = estimateHeight(html, width);
  const [measuredHeight, setMeasuredHeight] = useState<number | null>(null);
  useEffect(() => {
    setMeasuredHeight(null);
  }, [html, width]);
  useEffect(() => {
    if (!html || Platform.OS !== 'android' || measuredHeight !== null) return;
    // Filet de sécurité si l’événement natif n’arrive pas : ne jamais laisser un mail coupé.
    const fallback = setTimeout(() => setMeasuredHeight(estimatedHeight), 3000);
    return () => clearTimeout(fallback);
  }, [estimatedHeight, html, measuredHeight, width]);
  // Sous le pli, une grande estimation fausse computeVerticalScrollRange : Android
  // mesure d'abord avec 240 px, puis agrandit le cadre à la hauteur réelle.
  const height = measuredHeight ?? (Platform.OS === 'android' ? 240 : estimatedHeight);
  if (!html) {
    // Repli texte (mail sans version HTML) : couleurs de l'app, police à chasse fixe
    // comme les vrais clients mail.
    return (
      <View style={s.fallbackCard}>
        <Text style={s.fallback} selectable>{text}</Text>
      </View>
    );
  }
  const page = `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width, initial-scale=1">`
    + `<style>html,body{margin:0;padding:0;background:${C.card} !important;}`
    + `body{padding:12px;font-family:sans-serif;font-size:15px;line-height:1.5;color:${dark ? '#E8EAED' : '#1f2329'};}`
    + `img{max-width:100%;height:auto;}table{max-width:100%;}`
    + (dark
      ? `#mailcontent,#mailcontent *{color:#E8EAED !important;background-color:transparent !important;border-color:#3d3d3d !important;}`
        + `#mailcontent a{color:#8CE0CC !important;}#mailcontent hr{border-color:#3d3d3d !important;}`
      : `body{background:#ffffff !important;}a{color:#007E66;}`)
    + `</style></head><body><div id="mailcontent">${html}</div></body></html>`;
  return (
    <View style={s.card}>
      <WebView
        source={{ html: page }}
        style={[s.web, { height }]}
        javaScriptEnabled={false}
        domStorageEnabled={false}
        allowFileAccess={false}
        mixedContentMode="never"
        incognito
        scrollEnabled={false}
        nestedScrollEnabled={false}
        overScrollMode="never"
        showsVerticalScrollIndicator={false}
        originWhitelist={['*']}
        scrollEventThrottle={16}
        onScroll={(e: NativeSyntheticEvent<NativeScrollEvent>) => {
          const contentHeight = e.nativeEvent.contentSize?.height;
          if (contentHeight > 0 && (measuredHeight === null || Math.abs(contentHeight - height) > 3)) {
            setMeasuredHeight(Math.ceil(contentHeight) + 2);
          }
        }}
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
  fallbackCard: { backgroundColor: C.card, borderRadius: 10 },
  web: { backgroundColor: C.card },
  fallback: {
    fontSize: 14, lineHeight: 21, color: C.text, padding: 14,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
}));
