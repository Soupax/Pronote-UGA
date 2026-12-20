import type { ReactNode } from 'react';

import { PronoteDrawerProvider } from './pronote-drawer';

/** Sur téléphone : fournit le tiroir de navigation Pronote (voir frame.web.tsx pour l'ordinateur). */
export function Frame({ children }: { ready: boolean; children: ReactNode }) {
  return <PronoteDrawerProvider>{children}</PronoteDrawerProvider>;
}
