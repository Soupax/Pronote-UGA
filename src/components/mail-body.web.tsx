import { createElement } from 'react';

import { useTheme } from '@/theme';

/**
 * Corps d'un mail sur ordinateur (export web / Electron) : la version HTML assainie est
 * injectée dans une div sous la CSP stricte de l'app — script-src 'self' bloque scripts et
 * gestionnaires d'événements, form-action 'none' bloque les formulaires, frame-src 'none'
 * bloque les cadres. Les clics sur les liens sont interceptés : seuls http/https/mailto
 * s'ouvrent, dans le navigateur externe. Les images distantes se chargent automatiquement
 * (img-src https: dans la CSP, choix assumé, voir AGENTS.md). `text` sert de repli.
 */
export function MailBody({ html, text }: { html: string; text: string }) {
  const C = useTheme();
  if (!html) {
    return createElement('div', {
      style: { background: C.card, borderRadius: 10, padding: 14, color: C.text, fontSize: 15, lineHeight: 1.5, whiteSpace: 'pre-wrap' },
    }, text);
  }
  return createElement('div', {
    style: {
      background: C.card, borderRadius: 10, padding: '4px 14px', color: C.text,
      fontSize: 15, lineHeight: 1.55, overflowWrap: 'break-word',
    },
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
    dangerouslySetInnerHTML: { __html: html },
  });
}
