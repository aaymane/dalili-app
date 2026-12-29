import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { EASE_SHEET } from '@/theme/motion';
import { fonts } from '@/theme/tokens';

import { Text } from './Text';

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

function Column({ digit, size, color, delay }: { digit: number; size: number; color: string; delay: number }) {
  const line = Math.round(size * 1.16);
  const pos = useSharedValue(digit);
  useEffect(() => {
    pos.set(withTiming(digit, { duration: 520 + delay, easing: EASE_SHEET, reduceMotion: ReduceMotion.System }));
  }, [digit, pos, delay]);
  const roll = useAnimatedStyle(() => ({ transform: [{ translateY: -pos.get() * line }] }));
  return (
    <View style={{ height: line, width: Math.ceil(size * 0.635), overflow: 'hidden' }}>
      <Animated.View style={roll}>
        {DIGITS.map((d) => (
          <Text key={d} color={color} align="center" allowFontScaling={false} style={{ fontFamily: fonts.displayBlack, fontSize: size, lineHeight: line, height: line }}>
            {d}
          </Text>
        ))}
      </Animated.View>
    </View>
  );
}

/** Un nombre dont chaque chiffre roule jusqu'à sa nouvelle valeur, comme un compteur. Les unités partent les premières. */
export function RollingNumber({ value, size = 64, color = '#fff' }: { value: number; size?: number; color?: string }) {
  const digits = String(Math.round(Math.abs(value))).split('').map(Number);
  return (
    // Les chiffres se lisent toujours de gauche à droite, en arabe aussi.
    <View style={{ flexDirection: 'row', direction: 'ltr' }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {digits.map((d, i) => {
        const rank = digits.length - 1 - i;
        return <Column key={rank} digit={d} size={size} color={color} delay={rank * 90} />;
      })}
    </View>
  );
}
