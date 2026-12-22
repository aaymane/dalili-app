import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { NightStatusBar } from '@/components/layout/NightStatusBar';

/** L'affiche fixe derrière une fiche : elle remplit le haut de l'écran, la fiche se lève dessus. */
export function Poster({ children }: { children: ReactNode }) {
  return (
    <View style={[StyleSheet.absoluteFill, { height: 420 }]} pointerEvents="none">
      <NightStatusBar />
      {children}
    </View>
  );
}
