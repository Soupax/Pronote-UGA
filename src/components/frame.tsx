import type { ReactNode } from 'react';

/** Sur le téléphone, rien autour des écrans (voir frame.web.tsx pour l'ordinateur). */
export function Frame({ children }: { ready: boolean; children: ReactNode }) {
  return children;
}
