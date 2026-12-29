import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedProps, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';

import { useIsRTL } from '@/i18n';
import { EASE_IN_OUT } from '@/theme/motion';
import { useTheme } from '@/theme/scheme';
import { motion } from '@/theme/tokens';

const APath = Animated.createAnimatedComponent(Path);
const ACircle = Animated.createAnimatedComponent(Circle);
const H = 30;

/**
 * La progression comme un trajet : une courbe de vol, une escale par étape, la lumière qui avance de l'une à l'autre.
 * Utilisée par tous les parcours à étapes (onboarding, candidature, réservation).
 */
export function FlightPath({ width, progress, stops, color }: { width: number; progress: number; stops: number; color?: string }) {
  const { c, scheme } = useTheme();
  // Sur la nuit, les escales à venir restent visibles.
  const rest = scheme === 'dark' ? 'rgba(168,199,255,0.42)' : c.lineStrong;
  const rtl = useIsRTL();
  const reduce = useReducedMotion();
  const stroke = color ?? c.electric;
  const k = useSharedValue(progress);
  useEffect(() => {
    k.set(reduce ? progress : withTiming(progress, { duration: motion.slow, easing: EASE_IN_OUT }));
  }, [progress, reduce, k]);
  const pad = 9;
  const w = width - pad * 2;
  const at = (t: number) => ({ x: pad + w * t, y: H - 7 - 34 * t * (1 - t) * 1.6 });
  const mid = { x: width / 2, y: H - 7 - 34 * 0.8 };
  const d = `M ${pad} ${H - 7} Q ${mid.x} ${mid.y} ${width - pad} ${H - 7}`;
  // Longueur d'une courbe aussi plate : la corde plus un terme de flèche (erreur < 0,5 %).
  const length = w * (1 + (8 / 3) * ((34 * 0.4) / w) ** 2);
  const line = useAnimatedProps(() => ({ strokeDashoffset: length * (1 - k.get()) }));
  const head = useAnimatedProps(() => {
    const t = k.get();
    return { cx: pad + w * t, cy: H - 7 - 34 * t * (1 - t) * 1.6 };
  });
  return (
    <View style={[{ width, height: H }, rtl && { transform: [{ scaleX: -1 }] }]} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(progress * 100) }}>
      <Svg width={width} height={H}>
        <Path d={d} stroke={rest} strokeWidth={2} strokeDasharray="1 7" strokeLinecap="round" fill="none" />
        <APath d={d} stroke={stroke} strokeWidth={3} strokeLinecap="round" fill="none" strokeDasharray={`${length} ${length}`} animatedProps={line} />
        {Array.from({ length: stops }, (_, i) => {
          const p = at((i + 1) / stops);
          return <Circle key={i} cx={p.x} cy={p.y} r={3} fill={(i + 1) / stops <= progress ? stroke : rest} />;
        })}
        <ACircle animatedProps={head} r={8} fill={stroke} opacity={0.2} />
        <ACircle animatedProps={head} r={4.5} fill={stroke} />
      </Svg>
    </View>
  );
}
