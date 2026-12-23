import { createElement, type JSX } from 'react';

import { useDark, useTheme } from '@/theme';

/**
 * Corps d'un mail sur ordinateur (export web / Electron) : la version HTML assainie est
 * injectée dans une div sous la CSP stricte de l'app — script-src 'self' bloque scripts et
 * gestionnaires d'événements, form-action 'none' bloque les formulaires, frame-src 'none'
 * bloque les cadres. Les clics sur les liens sont interceptés : seuls http/https/mailto
 * s'ouvrent, dans le navigateur externe. Les images distantes se chargent automatiquement
 * (img-src https: dans la CSP + exception images du filtre de session, choix assumé,
 * voir AGENTS.md).
 *
 * Thème sombre : « mode lecture » — couleurs forcées lisibles (texte clair, fonds
 * transparents, liens accentués, images naturelles) injectées en <style> ; l'inversion
 * naive type Gmail laisse les gris moyens illisibles. Le défilement est celui de la page
 * (la div coule naturellement, pas de cadre à hauteur fixe). `text` sert de repli.
 */
export function MailBody({ html, text }: { html: string; text: string }): JSX.Element {
  const C = useTheme();
  const dark = useDark();
  if (!html) {
    return createElement('div', {
      style: {
        background: C.card, borderRadius: 10, padding: 14, color: C.text,
        fontSize: 14, lineHeight: 1.5, whiteSpace: 'pre-wrap', fontFamily: 'monospace',
      },
    }, text);
  }
  return createElement('div', {
    style: {
      background: C.card, borderRadius: 10, padding: '4px 14px',
      color: dark ? '#E8EAED' : '#1f2329', fontSize: 15, lineHeight: 1.55, overflowWrap: 'break-word',
    },
  },
    createElement('div', {
      id: 'mc',
      onClickCapture: (e: { target: EventTarget | null; preventDefault: () => void; stopPropagation: () => void }) => {
        const el = e.target as HTMLElement | null;
        const a = el?.closest?.('a');
        if (!a) return;
        const href = a.getAttribute('href') ?? '';
        e.preventDefault();
        e.stopPropagation();
        if (/^(https?|mailto):/i.test(href)) window.open(href, '_blank', 'noopener');
        // javascript:, data:, cid:… ne sont jamais suivis.
      },
      dangerouslySetInnerHTML: {
        // En thème sombre : mode lecture, couleurs forcées lisibles (fonds transparents).
        __html: (dark
          ? '<style>#mc,#mc *{color:#E8EAED !important;background-color:transparent !important;border-color:#3d3d3d !important}#mc a{color:#8CE0CC !important}#mc hr{border-color:#3d3d3d !important}</style>'
          : '') + html,
      },
    }));
}
