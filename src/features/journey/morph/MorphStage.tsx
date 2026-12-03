import type { ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import { RECEDE } from './geometry';
import { morphProgress, useMorph } from './state';

/**
 * L'app derrière une fiche qui s'ouvre : elle recule d'un rien (×0,94) et s'arrondit, comme une page posée sous
 * une autre. L'œil n'a plus qu'un endroit où regarder. Rien ne bouge tant qu'aucune fiche n'est ouverte.
 */
export function MorphStage({ children }: { children: ReactNode }) {
  const covered = useMorph((s) => s.open !== null);
  const style = useAnimatedStyle(() => {
    const k = morphProgress.get();
    return { transform: [{ scale: 1 - RECEDE * k }], borderRadius: 30 * k };
  });
  return (
    <Animated.View
      style={[styles.stage, style]}
      pointerEvents={covered ? 'none' : 'auto'}
      accessibilityElementsHidden={covered}
      importantForAccessibility={covered ? 'no-hide-descendants' : 'auto'}>
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  stage: { flex: 1, overflow: 'hidden' },
});
