import { useEffect, useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedProps, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient as SvgGradient, Stop } from 'react-native-svg';

import { EASE_OUT } from '@/theme/motion';
import { tactile } from '@/theme/tokens';

import { Avatar } from './Avatar';

const ACircle = Animated.createAnimatedComponent(Circle);

type Props = {
  name: string;
  uri?: string | null;
  cacheKey?: string | null;
  size?: number;
  color?: string;
  /** Part de l'anneau remplie (0 → 1). */
  progress?: number;
  /** `night` : anneau de verre sur la nuit ; `day` : anneau de nacre sur une surface claire. */
  on?: 'night' | 'day';
};

/** Un visage dans son anneau épais, comme une montre : l'arc turquoise dit où on en est. */
export function RingPortrait({ name, uri, cacheKey, size = 148, color, progress = 0, on = 'night' }: Props) {
  const reduce = useReducedMotion();
  const id = `ring${useId().replace(/\W/g, '')}`;
  const thick = Math.max(4, size * 0.068);
  const r = (size - thick) / 2 - 1;
  const around = 2 * Math.PI * r;
  const p = useSharedValue(0);
  useEffect(() => {
    p.set(reduce ? progress : withTiming(progress, { duration: 900, easing: EASE_OUT }));
  }, [progress, reduce, p]);
  const arc = useAnimatedProps(() => ({ strokeDashoffset: around * (1 - Math.max(0, Math.min(1, p.get()))), opacity: p.get() > 0.005 ? 1 : 0 }));
  const face = size - thick * 3.1;
  const night = on === 'night';
  const [hi, lo] = tactile.turquoise.face;
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: night ? 'rgba(190,225,255,0.14)' : '#EDF2FA',
        boxShadow: night
          ? 'inset 0px 1px 1px rgba(255,255,255,0.45), inset 0px -2px 6px rgba(4,12,40,0.45), 0px 18px 36px rgba(2,8,32,0.45)'
          : 'inset 0px 2px 3px rgba(30,50,110,0.16), inset 0px -1px 1px rgba(255,255,255,0.9)',
      }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Defs>
          <SvgGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={hi} />
            <Stop offset="1" stopColor={lo} />
          </SvgGradient>
        </Defs>
        <ACircle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={`url(#${id})`}
          strokeWidth={thick}
          strokeLinecap="round"
          strokeDasharray={`${around} ${around}`}
          animatedProps={arc}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      <View style={{ borderRadius: face / 2, boxShadow: '0px 4px 10px rgba(3,10,40,0.35)' }}>
        <Avatar name={name} uri={uri} cacheKey={cacheKey} size={face} color={color} />
      </View>
    </View>
  );
}
