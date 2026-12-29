import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Extrapolation, interpolate, useAnimatedStyle, useReducedMotion } from 'react-native-reanimated';

import { useScrollY } from '@/components/motion/scroll';
import { Text } from '@/components/ui/Text';
import { useIsRTL } from '@/i18n';
import { rise } from '@/theme/motion';

/** Le titre posé sur la nuit. Au défilement il recule et s'efface, comme un horizon qu'on dépasse. */
export function NightHero({ title, text, children }: { title: string; text?: string; children?: ReactNode }) {
  const y = useScrollY();
  const reduce = useReducedMotion();
  const rtl = useIsRTL();
  const recede = useAnimatedStyle(() => {
    const s = y?.get() ?? 0;
    if (reduce || s <= 0) return { opacity: 1, transform: [{ translateY: 0 }, { scale: 1 }] };
    return { opacity: interpolate(s, [20, 130], [1, 0], Extrapolation.CLAMP), transform: [{ translateY: s * 0.3 }, { scale: interpolate(s, [0, 200], [1, 0.94], Extrapolation.CLAMP) }] };
  });
  return (
    <View style={styles.hero}>
      <Animated.View entering={rise()}>
        <Animated.View style={[{ gap: 6, transformOrigin: rtl ? 'right center' : 'left center' }, recede]}>
          <Text variant="hero" color="#fff" accessibilityRole="header">
            {title}
          </Text>
          {text ? (
            <Text variant="body" color="rgba(226,240,255,0.80)">
              {text}
            </Text>
          ) : null}
        </Animated.View>
      </Animated.View>
      {children ? <Animated.View entering={rise(70)}>{children}</Animated.View> : null}
    </View>
  );
}

const styles = StyleSheet.create({ hero: { paddingHorizontal: 20, paddingTop: 6, paddingBottom: 14, gap: 18 } });
