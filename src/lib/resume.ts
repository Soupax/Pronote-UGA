import { AppState } from 'react-native';

/** Retour dans l'app (après le navigateur, par exemple). Renvoie la fonction d'arrêt. */
export function onResume(callback: () => void): () => void {
  const sub = AppState.addEventListener('change', (s) => {
    if (s === 'active') callback();
  });
  return () => sub.remove();
}
