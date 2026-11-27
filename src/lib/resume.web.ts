/**
 * Retour dans l'app : sur ordinateur, la fenêtre reprend la main (focus) sans avoir été cachée.
 * Renvoie la fonction d'arrêt.
 */
export function onResume(callback: () => void): () => void {
  const visible = () => {
    if (document.visibilityState === 'visible') callback();
  };
  window.addEventListener('focus', callback);
  document.addEventListener('visibilitychange', visible);
  return () => {
    window.removeEventListener('focus', callback);
    document.removeEventListener('visibilitychange', visible);
  };
}
