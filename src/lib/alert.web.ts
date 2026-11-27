import type { AlertButton } from 'react-native';

import { desktop } from './desktop';

/** `Alert.alert` ne fait rien sur le web : boîte de dialogue d'Electron, ou du navigateur en aperçu. */
export function alert(title: string, message?: string, buttons?: AlertButton[]): void {
  const list: AlertButton[] = buttons?.length ? buttons : [{ text: 'OK' }];
  const cancel = list.findIndex((b) => b.style === 'cancel');
  if (desktop) {
    desktop.dialog({ title, message, buttons: list.map((b) => b.text ?? 'OK'), cancelId: cancel < 0 ? undefined : cancel })
      .then((i) => list[i]?.onPress?.(), () => {});
    return;
  }
  const text = [title, message].filter(Boolean).join('\n\n');
  if (list.length === 1) {
    window.alert(text);
    list[0].onPress?.();
    return;
  }
  // Le navigateur ne propose que deux choix : le dernier bouton, ou l'annulation.
  const chosen = window.confirm(`${text}\n\n${list.at(-1)?.text ?? 'OK'} ?`) ? list.at(-1) : list[cancel];
  chosen?.onPress?.();
}
