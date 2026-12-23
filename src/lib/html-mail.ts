/**
 * Assainissement du HTML des mails avant affichage (défense en profondeur).
 *
 * Barrières principales, indépendamment de ce filtre :
 * - mobile : le rendu se fait dans une WebView SANS JavaScript, les liens sont interceptés ;
 * - ordinateur : injection dans une div sous la CSP de l'app (script-src 'self' bloque scripts
 *   et gestionnaires d'événements, form-action 'none' bloque les formulaires, frame-src 'none'
 *   bloque les cadres), liens interceptés vers le navigateur externe.
 *
 * Ce filtre retire en plus les balises et attributs actifs. Les images distantes sont
 * conservées : leur chargement automatique est un choix assumé (pixel de suivi possible,
 * voir AGENTS.md). Seules les images data: matricielles (png, jpeg, gif, webp) sont gardées.
 * Le HTML source conserve le `dfsrc` défangué par Zimbra : l'affichage local le rétablit
 * via `restoreMailImagesForDisplay` ; l'envoi applique sa propre validation dans
 * `sanitizeOutgoingHtml` selon le choix documenté dans AGENTS.md.
 */
export function restoreMailImagesForDisplay(html: string): string {
  // Restaurer l'attribut avant de valider son URL, comme dans l'ancien filtre :
  // un dfsrc dangereux ne doit jamais devenir un src actif après coup.
  return sanitizeMailHtml(html.replace(/(\s)dfsrc(\s*=)/gi, '$1src$2'));
}

export function sanitizeMailHtml(html: string): string {
  return html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<\s*(script|iframe|object|embed|form|input|button|textarea|select|option|meta|link|base)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '')
    .replace(/<\s*\/?\s*(script|iframe|object|embed|form|input|button|textarea|select|option|meta|link|base)\b[^>]*\/?>/gi, '')
    .replace(/\s+on[a-z]{3,}\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/\s+srcdoc\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/\s+(href|src|action|formaction|background)\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, (match, _attr: string, raw: string) => {
      const url = raw.replace(/^["']|["']$/g, '').trim();
      if (/^(javascript|vbscript)\s*:/i.test(url)) return '';
      if (/^data\s*:/i.test(url) && !/^data:image\/(png|jpe?g|gif|webp)[;,]/i.test(url)) return '';
      return match;
    });
}
