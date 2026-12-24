import { MAX_INLINE_IMAGE_BYTES, MAX_INLINE_TOTAL_BYTES } from './file-limits';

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

export type MailInlineImage = { cid: string; part: string; mimetype: string };
export type ResolvedInlineImage = { src: string; bytes: number };

/** Type MIME canonique des seules images matricielles acceptées dans le HTML. */
export function matrixImageMimeType(value: string): string {
  const mimetype = value.split(';', 1)[0].trim().toLowerCase();
  return /^image\/(?:png|jpe?g|gif|webp)$/.test(mimetype) ? mimetype : '';
}

/**
 * Remplace les `cid:` par des data URL, séquentiellement pour borner le pic mémoire/réseau.
 * Chaque image reçoit au plus 10 Mo et le budget total de 25 Mo est réservé avant chaque
 * téléchargement, y compris en cas d'échec ; au-delà, le `cid:` reste affiché.
 * Le HTML est assaini une dernière fois APRÈS les insertions, qui ne doivent jamais contourner le filtre.
 */
export async function resolveMailInlineImages(
  html: string,
  images: readonly MailInlineImage[],
  resolve: (image: MailInlineImage, mimetype: string, maxBytes: number) => Promise<ResolvedInlineImage>,
): Promise<string> {
  let output = html;
  let remaining = MAX_INLINE_TOTAL_BYTES;
  for (const image of images) {
    const plain = `cid:${image.cid}`;
    const bracketed = `cid:<${image.cid}>`;
    if (!output.includes(plain) && !output.includes(bracketed)) continue;
    const mimetype = matrixImageMimeType(image.mimetype);
    if (!mimetype) continue;
    const allowance = Math.min(MAX_INLINE_IMAGE_BYTES, remaining);
    if (allowance <= 0) break;
    // Réserver le pire cas borne aussi les échecs ; seul le succès rend la partie non utilisée.
    remaining -= allowance;
    try {
      const { src, bytes } = await resolve(image, mimetype, allowance);
      if (!Number.isSafeInteger(bytes) || bytes < 0 || bytes > allowance) {
        remaining = 0; // Réponse invalide : ne plus aucun téléchargement.
        continue;
      }
      remaining += allowance - bytes;
      if (typeof src !== 'string' || !src) continue;
      output = output.split(plain).join(src).split(bracketed).join(src);
    } catch {
      // La réservation n'est pas remboursée : même des échecs répétés restent bornés.
    }
  }
  return sanitizeMailHtml(output);
}

export function restoreMailImagesForDisplay(html: string): string {
  // Restaurer l'attribut avant de valider son URL : un dfsrc dangereux ne doit jamais devenir actif.
  return sanitizeMailHtml(html.replace(/(\s)dfsrc(\s*=)/gi, '$1src$2'));
}

/** Décode les entités pertinentes puis retire les contrôles ignorés par les navigateurs dans un schéma. */
function urlScheme(url: string): string {
  const decoded = url.replace(
    /&(?:#(\d+);?|#x([\da-f]+);?|(colon|tab|newline)(?:;|(?![a-z0-9=])))/gi,
    (match: string, decimal: string | undefined, hexadecimal: string | undefined, named: string | undefined) => {
      if (named) {
        const name = named.toLowerCase();
        return name === 'colon' ? ':' : name === 'tab' ? '\t' : '\n';
      }
      const code = decimal !== undefined ? Number.parseInt(decimal, 10) : Number.parseInt(hexadecimal ?? '', 16);
      return code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : match;
    },
  );
  return decoded.replace(/[\u0000-\u0020\u007f]/g, '');
}

export function sanitizeMailHtml(html: string): string {
  return html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<\s*(script|iframe|object|embed|form|input|button|textarea|select|option|meta|link|base)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '')
    .replace(/<\s*\/?\s*(script|iframe|object|embed|form|input|button|textarea|select|option|meta|link|base)\b[^>]*\/?>/gi, '')
    .replace(/\s+on[a-z]{3,}\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/\s+srcdoc\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/\s+(srcset|xlink:href)\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/\s+(href|src|action|formaction|background)\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, (match, _attr: string, raw: string) => {
      const url = raw.replace(/^["']|["']$/g, '').trim();
      const scheme = urlScheme(url);
      if (/^(javascript|vbscript):/i.test(scheme)) return '';
      if (/^data:/i.test(scheme)) {
        const mimetype = /^data:([^;,]+)[;,]/i.exec(scheme)?.[1] ?? '';
        if (!matrixImageMimeType(mimetype)) return '';
      }
      return match;
    });
}
