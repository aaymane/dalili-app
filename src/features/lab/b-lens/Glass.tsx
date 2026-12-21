import { Canvas, Circle, RadialGradient, Rect, vec } from '@shopify/react-native-skia';
import { BlurView } from 'expo-blur';
import { Platform, StyleSheet, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import { useDerivedValue, useReducedMotion, type SharedValue } from 'react-native-reanimated';

import { B } from './theme';

/**
 * Surface de verre : flou réel du système sur iPhone (UIVisualEffectView), voile clair et liseré lumineux.
 * Sur Android, `expo-blur` sans méthode expérimentale ne floute pas : un voile plus opaque garde la lisibilité.
 */
export function Glass({ style, radius = 28, children, intensity = 46 }: { style?: StyleProp<ViewStyle>; radius?: number; children?: React.ReactNode; intensity?: number }) {
  return (
    <View style={[{ borderRadius: radius, overflow: 'hidden' }, style]}>
      {Platform.OS === 'ios' ? <BlurView intensity={intensity} tint="systemUltraThinMaterialLight" style={StyleSheet.absoluteFill} /> : null}
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: B.glassTint, borderRadius: radius, borderWidth: 1, borderColor: B.glassEdge }]} />
      {children}
    </View>
  );
}

/**
 * Le champ de lumière derrière le verre : quatre halos (dégradés radiaux, aucun flou à calculer).
 * Immobile au repos : animé en boucle, il obligeait chaque surface de verre à recalculer son flou à chaque image
 * (mesuré : ~30 images/s au repos dans le simulateur). Il ne bouge qu'en parallaxe au défilement, plus lentement
 * que le verre (profondeur), quand le flou se recalcule de toute façon.
 */
export function Aurora({ scrollY }: { scrollY: SharedValue<number> }) {
  const { width: w, height: h } = useWindowDimensions();
  const reduce = useReducedMotion();
  const dy = useDerivedValue(() => (reduce ? 0 : -Math.max(-60, Math.min(scrollY.get(), 900)) * 0.12));
  const c1 = useDerivedValue(() => vec(w * 0.12, h * 0.1 + dy.get()));
  const c2 = useDerivedValue(() => vec(w * 0.98, h * 0.24 + dy.get() * 1.4));
  const c3 = useDerivedValue(() => vec(w * 0.26, h * 0.64 + dy.get() * 0.8));
  const c4 = useDerivedValue(() => vec(w * 0.92, h * 0.9 + dy.get() * 1.2));
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Canvas style={StyleSheet.absoluteFill}>
        <Rect x={0} y={0} width={w} height={h} color={B.bg} />
        <Circle c={c1} r={w * 0.85}>
          <RadialGradient c={c1} r={w * 0.85} colors={['rgba(61,107,255,0.42)', 'rgba(61,107,255,0)']} />
        </Circle>
        <Circle c={c2} r={w * 0.75}>
          <RadialGradient c={c2} r={w * 0.75} colors={['rgba(139,108,255,0.36)', 'rgba(139,108,255,0)']} />
        </Circle>
        <Circle c={c3} r={w * 0.8}>
          <RadialGradient c={c3} r={w * 0.8} colors={['rgba(92,225,181,0.30)', 'rgba(92,225,181,0)']} />
        </Circle>
        <Circle c={c4} r={w * 0.7}>
          <RadialGradient c={c4} r={w * 0.7} colors={['rgba(127,200,255,0.34)', 'rgba(127,200,255,0)']} />
        </Circle>
      </Canvas>
    </View>
  );
}
