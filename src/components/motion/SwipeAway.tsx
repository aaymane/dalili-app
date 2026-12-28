import type { ReactNode } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { Text } from '@/components/ui/Text';
import { haptics } from '@/lib/haptics';
import { EASE_OUT } from '@/theme/motion';
import { makeStyles, useTheme } from '@/theme/scheme';
import { motion } from '@/theme/tokens';

/**
 * Une ligne qu'on range en la glissant d'un côté ou de l'autre. Elle suit le doigt ; passé le seuil, un petit déclic le
 * dit, et lâcher la fait partir. En dessous, elle revient. Le défilement vertical garde la priorité.
 */
export function SwipeAway({ label, onAway, children }: { label: string; onAway: () => void; children: ReactNode }) {
  const { c } = useTheme();
  const styles = useStyles();
  const { width } = useWindowDimensions();
  const reduce = useReducedMotion();
  const x = useSharedValue(0);
  const armed = useSharedValue(false);
  const limit = width * 0.3;
  const pan = Gesture.Pan()
    .activeOffsetX([-14, 14])
    .failOffsetY([-12, 12])
    .onUpdate((e) => {
      x.set(e.translationX);
      const over = Math.abs(e.translationX) > limit;
      if (over !== armed.get()) {
        armed.set(over);
        scheduleOnRN(haptics.select);
      }
    })
    .onEnd((e) => {
      const far = Math.abs(e.translationX) > limit || (Math.abs(e.velocityX) > 900 && Math.abs(e.translationX) > 40 && Math.sign(e.velocityX) === Math.sign(e.translationX));
      armed.set(false);
      if (!far) {
        x.set(withSpring(0, { ...motion.springSoft, velocity: e.velocityX }));
        return;
      }
      x.set(
        withTiming(Math.sign(e.translationX) * width, { duration: reduce ? 0 : 220, easing: EASE_OUT }, (done) => {
          if (done) scheduleOnRN(onAway);
        }),
      );
    });
  const row = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));
  const under = useAnimatedStyle(() => ({ opacity: interpolate(Math.abs(x.get()), [0, limit * 0.4, limit], [0, 0.5, 1], 'clamp') }));
  return (
    <View accessibilityActions={[{ name: 'delete', label }]} onAccessibilityAction={onAway}>
      <Animated.View style={[styles.under, under]} accessible={false}>
        <Text variant="smallStrong" color={c.electric}>
          {label}
        </Text>
        <Text variant="smallStrong" color={c.electric}>
          {label}
        </Text>
      </Animated.View>
      <GestureDetector gesture={pan}>
        <Animated.View style={[styles.row, row]}>{children}</Animated.View>
      </GestureDetector>
    </View>
  );
}

const useStyles = makeStyles(({ c }) => ({
  under: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, backgroundColor: c.electricSoft },
  row: { backgroundColor: c.card },
}));
