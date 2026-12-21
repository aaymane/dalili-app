import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';

import { depth, motion, radius as radii, type Material } from '@/theme/tokens';

import { Glass } from './Glass';

/**
 * Une carte qui a une épaisseur : elle s'incline vers le doigt et la lumière le suit dans la matière, puis tout
 * revient au repos. Le geste ne prend rien : le défilement et les boutons posés dessus marchent normalement.
 */
export function SpatialCard({ material = 'aurora', radius = radii.xl, dawn, style, contentStyle, children }: { material?: Material; radius?: number; dawn?: number; style?: StyleProp<ViewStyle>; contentStyle?: StyleProp<ViewStyle>; children: ReactNode }) {
  const reduce = useReducedMotion();
  const size = useSharedValue({ w: 1, h: 1 });
  const light = useSharedValue({ x: 0.22, y: 0.04 });
  const touch = useSharedValue(0);
  const rx = useSharedValue(0);
  const ry = useSharedValue(0);
  const follow = (x: number, y: number) => {
    'worklet';
    const u = Math.min(1, Math.max(0, x / size.get().w));
    const v = Math.min(1, Math.max(0, y / size.get().h));
    light.set(withSpring({ x: u, y: v }, motion.springLight));
    if (reduce) return;
    ry.set(withSpring((u - 0.5) * depth.tilt, motion.springSoft));
    rx.set(withSpring((0.5 - v) * depth.tilt, motion.springSoft));
  };
  const gesture = Gesture.Manual()
    .onTouchesDown((e) => {
      touch.set(withSpring(1, motion.springLight));
      follow(e.allTouches[0].x, e.allTouches[0].y);
    })
    .onTouchesMove((e) => follow(e.allTouches[0].x, e.allTouches[0].y))
    .onFinalize(() => {
      touch.set(withSpring(0, motion.springLight));
      light.set(withSpring({ x: 0.22, y: 0.04 }, motion.springLight));
      rx.set(withSpring(0, motion.springSoft));
      ry.set(withSpring(0, motion.springSoft));
    })
    .onTouchesUp((_, s) => s.end())
    .onTouchesCancelled((_, s) => s.end());
  const tilt = useAnimatedStyle(() => ({ transform: [{ perspective: depth.perspective }, { rotateX: `${rx.get()}deg` }, { rotateY: `${ry.get()}deg` }] }));
  return (
    <GestureDetector gesture={gesture}>
      <Animated.View style={[style, tilt]} onLayout={(e) => size.set({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <Glass material={material} radius={radius} light={light} touch={touch} dawn={dawn} style={StyleSheet.absoluteFill} />
        </View>
        <View style={contentStyle}>{children}</View>
      </Animated.View>
    </GestureDetector>
  );
}
