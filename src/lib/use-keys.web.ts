import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';

/** Flèches gauche et droite, seulement quand l'écran est affiché et hors d'un champ de saisie. */
export function useArrowKeys(onLeft: () => void, onRight: () => void): void {
  useFocusEffect(useCallback(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return;
      if (e.key === 'ArrowLeft') onLeft();
      else if (e.key === 'ArrowRight') onRight();
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onLeft, onRight]));
}
