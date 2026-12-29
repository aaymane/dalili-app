import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedProps, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';

import { useIsRTL } from '@/i18n';
import { EASE_IN_OUT } from '@/theme/motion';
import { useTheme } from '@/theme/scheme';
import { motion } from '@/theme/tokens';

const APath = Animated.createAnimatedComponent(Path);
const ACircle = Animated.createAnimatedComponent(Circle);
const H = 30;
/** L'avion vu de dessus, le nez vers la droite (le même que sur la Terre). */
const PLANE = 'M12 0C12 1 10.6 1.6 9 1.6L3.6 1.6 -1.6 10 -4 10 -1.4 1.6 -6.2 1.6 -8.2 4.4 -10 4.4 -8.8 0 -10 -4.4 -8.2 -4.4 -6.2 -1.6 -1.4 -1.6 -4 -10 -1.6 -10 3.6 -1.6 9 -1.6C10.6 -1.6 12 -1 12 0Z';

/**
 * La progression comme un trajet : une courbe de vol, une escale par étape, l'avion qui avance de l'une à l'autre.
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
  const craft = useAnimatedStyle(() => {
    const t = k.get();
    const slope = (-34 * 1.6 * (1 - 2 * t)) / w;
    return { transform: [{ translateX: pad + w * t }, { translateY: H - 7 - 34 * t * (1 - t) * 1.6 }, { rotate: `${Math.atan(slope)}rad` }] };
  });
  const halo = useAnimatedProps(() => {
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
        <ACircle animatedProps={halo} r={9} fill={stroke} opacity={0.34} />
      </Svg>
      {/* L'avion, tourné dans le sens du trajet. */}
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: -12, top: -12, width: 24, height: 24 }, craft]}>
        <Svg width={24} height={24} viewBox="-12 -12 24 24">
          <Path d={PLANE} fill={scheme === 'dark' ? '#FFFFFF' : stroke} />
        </Svg>
      </Animated.View>
    </View>
  );
}
