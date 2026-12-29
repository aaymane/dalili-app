import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import type { Icon } from '@/components/icons';
import { pop } from '@/theme/motion';
import { useTheme } from '@/theme/scheme';
import { gradients } from '@/theme/tokens';

type Props = {
  icon: Icon;
  size?: number;
  /** Posée sur une plaque allumée : le carré s'éclaircit. */
  lit?: boolean;
  /** Toujours sur la nuit, quel que soit le thème. */
  night?: boolean;
  /** Arrivée de l'icône dans son carré (ms). */
  delay?: number;
};

/** L'icône maison dans son carré de verre, comme sur l'accueil. Sur une page claire, le carré garde le bleu de la nuit. */
export function IconGlass({ icon: Icon, size = 52, lit, night, delay = 0 }: Props) {
  const { scheme } = useTheme();
  const deep = scheme === 'light' && !night && !lit;
  const round = { borderRadius: size * 0.36 };
  return (
    <View style={[styles.square, round, { width: size, height: size }, lit && styles.lit, deep && styles.deep]}>
      {deep ? <LinearGradient colors={gradients.electric} start={{ x: 0.2, y: 0 }} end={{ x: 0.8, y: 1 }} style={[StyleSheet.absoluteFill, round]} /> : null}
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, round, styles.rim, (deep || lit) && styles.rimLit]} />
      <Animated.View entering={pop(delay)}>
        <Icon size={size * 0.48} color="#fff" />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  square: { alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(168,199,255,0.14)' },
  lit: { backgroundColor: 'rgba(255,255,255,0.22)' },
  deep: { backgroundColor: gradients.electric[1], boxShadow: '0px 8px 16px -6px rgba(36,91,255,0.55)' },
  rim: { boxShadow: 'inset 0px 1px 1px rgba(255,255,255,0.28), inset 0px 0px 0px 1px rgba(168,199,255,0.26)' },
  rimLit: { boxShadow: 'inset 0px 1px 1px rgba(255,255,255,0.7), inset 0px -6px 10px -5px rgba(190,222,255,0.8), inset 0px 0px 0px 1px rgba(255,255,255,0.22)' },
});
