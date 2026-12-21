import { useEffect } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedProps, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Line, Path } from 'react-native-svg';

import { EASE_OUT } from '@/theme/motion';

import { C } from './theme';

/*
 * L'encre du carnet est dessinée en SVG (pas en Skia) : la page doit pouvoir être photographiée pour la pliure,
 * et les vues SVG sont capturées par `makeImageFromView`, pas les surfaces Metal.
 */

const APath = Animated.createAnimatedComponent(Path);

const BOX = 'M3.2 4.1 C 9 3.4, 16 3.7, 22.6 3.3 C 23.1 9, 22.7 16, 23.1 22.4 C 16 22.9, 9 22.5, 3.4 22.9 C 3.0 16, 3.5 9, 3.2 4.1 Z';
const TICK = 'M6.4 13.6 L 11 18.6 L 21.6 4.6';
const TICK_LEN = 25;

/** Case cochée au stylo : le trait se trace (280 ms, sortie douce) quand on coche, s'efface vite quand on décoche. */
export function InkCheck({ checked, color = C.pen, size = 26 }: { checked: boolean; color?: string; size?: number }) {
  const reduce = useReducedMotion();
  const p = useSharedValue(checked ? 1 : 0);
  useEffect(() => {
    p.set(withTiming(checked ? 1 : 0, { duration: reduce ? 0 : checked ? 300 : 140, easing: EASE_OUT }));
  }, [checked, p, reduce]);
  const props = useAnimatedProps(() => ({ strokeDashoffset: TICK_LEN * (1 - p.get()) }));
  return (
    <Svg width={size} height={size} viewBox="0 0 26 26">
      <Path d={BOX} stroke={C.pencil} strokeWidth={1.3} fill="none" strokeLinejoin="round" />
      <APath d={TICK} stroke={color} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" fill="none" strokeDasharray={[TICK_LEN, TICK_LEN]} animatedProps={props} />
    </Svg>
  );
}

/** Cercle au stylo rouge autour de ce qui bloque, tracé une fois à l'affichage. */
export function RedCircle({ width, height, delay = 500 }: { width: number; height: number; delay?: number }) {
  const reduce = useReducedMotion();
  const len = Math.PI * (width + height + 24) * 0.62;
  const p = useSharedValue(reduce ? 1 : 0);
  useEffect(() => {
    if (!reduce) p.set(withDelay(delay, withTiming(1, { duration: 620, easing: Easing.inOut(Easing.quad) })));
  }, [p, reduce, delay]);
  const props = useAnimatedProps(() => ({ strokeDashoffset: len * (1 - p.get()) }));
  // Un ovale à main levée un peu plus grand que le mot, qui ne se referme pas tout à fait (comme au stylo).
  const P = 6;
  const w = width + P * 2;
  const h = height + P * 2;
  const d = `M${w * 0.1} ${h * 0.28} C ${w * 0.28} ${h * 0.02}, ${w * 0.8} ${h * 0.0}, ${w * 0.96} ${h * 0.38} C ${w * 1.0} ${h * 0.82}, ${w * 0.62} ${h * 0.98}, ${w * 0.32} ${h * 0.95} C ${w * 0.08} ${h * 0.92}, ${w * 0.0} ${h * 0.62}, ${w * 0.06} ${h * 0.4} C ${w * 0.1} ${h * 0.26}, ${w * 0.22} ${h * 0.14}, ${w * 0.36} ${h * 0.1}`;
  return (
    <Svg width={w} height={h} style={{ position: 'absolute', left: -P, top: -P }} pointerEvents="none">
      <APath d={d} stroke={C.red} strokeWidth={1.8} fill="none" strokeLinecap="round" strokeDasharray={[len, len]} animatedProps={props} />
    </Svg>
  );
}

/** Flèche tracée à la main (courbe + pointe). */
export function HandArrow({ width = 60, height = 28, color = C.red, flip, up }: { width?: number; height?: number; color?: string; flip?: boolean; up?: boolean }) {
  if (up)
    return (
      <Svg width={width} height={height} viewBox="0 0 26 18" pointerEvents="none">
        <Path d="M22 16 C 16 14, 9 10, 5 3" stroke={color} strokeWidth={1.7} fill="none" strokeLinecap="round" />
        <Path d="M4.5 10 L 4.8 2.6 L 11.5 4.2" stroke={color} strokeWidth={1.7} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    );
  return (
    <Svg width={width} height={height} viewBox="0 0 60 28" style={flip ? { transform: [{ scaleX: -1 }] } : undefined} pointerEvents="none">
      <Path d="M3 6 C 18 2, 38 4, 52 20" stroke={color} strokeWidth={1.8} fill="none" strokeLinecap="round" />
      <Path d="M43 20 L 53 21 L 51 11" stroke={color} strokeWidth={1.8} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Soulignement à main levée (onglet actif, titre). */
export function Underline({ width, color = C.pen }: { width: number; color?: string }) {
  return (
    <Svg width={width} height={8} pointerEvents="none">
      <Path d={`M2 5 C ${width * 0.3} 2.5, ${width * 0.7} 6.5, ${width - 2} 3.5`} stroke={color} strokeWidth={2} fill="none" strokeLinecap="round" />
    </Svg>
  );
}

/** Lignes du papier (statiques). */
export function Rules({ width, height, gap = 30, top = 0 }: { width: number; height: number; gap?: number; top?: number }) {
  const n = Math.floor((height - top) / gap);
  return (
    <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
      {Array.from({ length: n }, (_, i) => (
        <Line key={i} x1={0} x2={width} y1={top + (i + 1) * gap} y2={top + (i + 1) * gap} stroke={C.rule} strokeWidth={1} />
      ))}
    </Svg>
  );
}

/** Ruban de masquage translucide. */
export function Tape({ color = C.tapeYellow, rotate = -4, style }: { color?: string; rotate?: number; style?: StyleProp<ViewStyle> }) {
  return <View pointerEvents="none" style={[styles.tape, { backgroundColor: color, transform: [{ rotate: `${rotate}deg` }] }, style]} />;
}

/** Coin corné (bas de la page, côté où elle tourne). */
export function DogEar({ size = 34 }: { size?: number }) {
  return (
    <Svg width={size} height={size} pointerEvents="none">
      <Path d={`M0 ${size} L ${size} 0 L ${size} ${size} Z`} fill={C.desk} />
      <Path d={`M0 ${size} L ${size} 0 L ${size * 0.12} ${size * 0.12} Z`} fill={C.paperEdge} />
      <Path d={`M0 ${size} L ${size} 0`} stroke="rgba(31,40,80,0.12)" strokeWidth={1} />
    </Svg>
  );
}

const styles = StyleSheet.create({
  tape: { position: 'absolute', width: 86, height: 24, borderRadius: 2 },
});
