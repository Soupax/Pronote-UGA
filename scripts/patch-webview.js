'use strict';

/**
 * Mesure native de la hauteur des mails dans react-native-webview 14.0.1.
 *
 * La bibliothèque n'émet pas la hauteur du contenu Android au chargement. Ce
 * patch utilise son événement onScroll existant pour transmettre le range réel,
 * sans JavaScript dans le HTML. Il est volontairement vérifié à version exacte :
 * une mise à jour de la dépendance doit faire relire ce correctif.
 */
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const packageRoot = path.join(root, 'node_modules', 'react-native-webview');
const version = require(path.join(packageRoot, 'package.json')).version;
if (version !== '14.0.1') {
  throw new Error(`Patch WebView à revoir pour react-native-webview ${version} (version attendue : 14.0.1).`);
}

const javaRoot = path.join(packageRoot, 'android', 'src', 'main', 'java', 'com', 'reactnativecommunity', 'webview');
const viewPath = path.join(javaRoot, 'RNCWebView.java');
const clientPath = path.join(javaRoot, 'RNCWebViewClient.java');
const view = fs.readFileSync(viewPath, 'utf8');
const client = fs.readFileSync(clientPath, 'utf8');
const marker = 'dispatchContentSizeEvent';

if (view.includes(marker) || client.includes(marker)) {
  if (view.includes(marker) && client.includes(marker)) {
    console.log('Patch WebView déjà appliqué.');
    process.exit(0);
  }
  throw new Error('Patch WebView partiellement appliqué : restaurer la dépendance avant de relancer.');
}

function replaceOnce(text, before, after, label) {
  const first = text.indexOf(before);
  if (first < 0 || text.indexOf(before, first + before.length) >= 0) {
    throw new Error(`Patch WebView impossible : repère introuvable ou ambigu (${label}).`);
  }
  return text.slice(0, first) + after + text.slice(first + before.length);
}

let patchedView = replaceOnce(view, `    public void setHasScrollEvent(boolean hasScrollEvent) {
        this.hasScrollEvent = hasScrollEvent;
    }
`, `    public void setHasScrollEvent(boolean hasScrollEvent) {
        this.hasScrollEvent = hasScrollEvent;
        // Le HTML peut être chargé avant l'enregistrement du handler onScroll.
        // Mesurer à l'activation évite de laisser ces mails à leur estimation.
        if (hasScrollEvent) {
            post(this::dispatchContentSizeEvent);
            postDelayed(this::dispatchContentSizeEvent, 250);
        }
    }

    // Mesure native pour les contenus dont le parent React Native défile.
    public void dispatchContentSizeEvent() {
        if (!hasScrollEvent || getWidth() == 0 || getHeight() == 0) return;
        int contentHeight = computeVerticalScrollRange();
        dispatchEvent(this, ScrollEvent.obtain(
                RNCWebViewWrapper.getReactTagFromWebView(this),
                ScrollEventType.SCROLL,
                getScrollX(), getScrollY(), 0, 0,
                computeHorizontalScrollRange(), contentHeight,
                getWidth(), getHeight()));
    }
`, 'méthode de mesure');

patchedView = replaceOnce(patchedView, `        if (sendContentSizeChangeEvents) {
            dispatchEvent(
                    this,
                    new ContentSizeChangeEvent(
                            RNCWebViewWrapper.getReactTagFromWebView(this),
                            w,
                            h
                    )
            );
        }
`, `        if (sendContentSizeChangeEvents) {
            dispatchEvent(
                    this,
                    new ContentSizeChangeEvent(
                            RNCWebViewWrapper.getReactTagFromWebView(this),
                            w,
                            h
                    )
            );
        }
        // Ne pas mesurer un simple changement de hauteur : cela bouclerait avec
        // la mise à jour React Native. Une rotation change en revanche la largeur.
        if (w != ow) post(this::dispatchContentSizeEvent);
`, 'changement de taille');

let patchedClient = replaceOnce(client, `            reactWebView.callInjectedJavaScript();

            emitFinishEvent(webView, url);
`, `            reactWebView.callInjectedJavaScript();

            emitFinishEvent(webView, url);
            webView.post(() -> reactWebView.dispatchContentSizeEvent());
            webView.postDelayed(() -> reactWebView.dispatchContentSizeEvent(), 250);
`, 'fin de chargement');

patchedClient = replaceOnce(patchedClient, `    @Override
    public void doUpdateVisitedHistory (WebView webView, String url, boolean isReload) {
`, `    @Override
    public void onLoadResource(WebView webView, String url) {
        super.onLoadResource(webView, url);
        if (webView instanceof RNCWebView) {
            webView.post(() -> ((RNCWebView) webView).dispatchContentSizeEvent());
        }
    }

    @Override
    public void doUpdateVisitedHistory (WebView webView, String url, boolean isReload) {
`, 'chargement des images');

fs.writeFileSync(viewPath, patchedView);
fs.writeFileSync(clientPath, patchedClient);
console.log('Patch WebView 14.0.1 appliqué : mesure native de la hauteur des mails.');
