import { useIsFocused } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

/**
 * Barre d'état claire (heure, batterie en blanc) sur un fond nuit. La racine la règle sur le thème (`_layout.tsx`) :
 * sans ce composant, elle restait noire sur le ciel en thème clair. Seulement quand l'écran est au premier plan :
 * sinon l'écran clair posé par-dessus garderait un texte blanc illisible.
 */
export function NightStatusBar() {
  const focused = useIsFocused();
  return focused ? <StatusBar style="light" animated /> : null;
}
