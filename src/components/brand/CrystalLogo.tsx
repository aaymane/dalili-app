import { Canvas, Group, Image, rect, useImage } from '@shopify/react-native-skia';
import { View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { useDerivedValue, useReducedMotion, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useEffect } from 'react';

import { EASE_IN_OUT } from '@/theme/motion';
import { motion } from '@/theme/tokens';

import { useDeviceTilt } from './Holo';

/** La planche (design/aurora/scripts/crystal_sheet.sh) : 24 vues de -32° à +32°, 6 colonnes. */
const COUNT = 24;
const COLS = 6;
const ROWS = COUNT / COLS;
const REST = 13;

/**
 * Le logo taillé dans le cristal (rendu Blender, source : design/aurora). Le doigt le fait tourner, l'inclinaison du
 * téléphone aussi ; à l'arrivée il fait un seul demi-tour. Ce sont les 24 vues d'un vrai objet 3D, pas un effet.
 */
export function CrystalLogo({ size = 150 }: { size?: number }) {
  const sheet = useImage(require('@/assets/aurora/crystal-logo.webp'));
  const reduce = useReducedMotion();
  const tilt = useDeviceTilt();
  const turn = useSharedValue(REST);
  useEffect(() => {
    if (reduce) return;
    turn.set(withSequence(withTiming(2, { duration: 0 }), withDelay(120, withTiming(REST, { duration: 1500, easing: EASE_IN_OUT }))));
  }, [reduce, turn]);
  const pan = Gesture.Pan()
    .enabled(!reduce)
    .activeOffsetX([-4, 4])
    .onUpdate((e) => {
      turn.set(Math.max(0, Math.min(COUNT - 1, REST + (e.translationX / size) * 16)));
    })
    .onFinalize(() => {
      turn.set(withSpring(REST, motion.springHeavy));
    });
  const move = useDerivedValue(() => {
    const i = Math.max(0, Math.min(COUNT - 1, Math.round(turn.get() + (reduce ? 0 : tilt.get().x * 6))));
    return [{ translateX: -(i % COLS) * size }, { translateY: -Math.floor(i / COLS) * size }];
  });
  return (
    <GestureDetector gesture={pan}>
      <View style={{ width: size, height: size }} accessible accessibilityRole="image" accessibilityLabel="DALILI">
        <Canvas style={{ width: size, height: size }}>
          <Group clip={rect(0, 0, size, size)}>
            <Group transform={move}>
              <Image image={sheet} x={0} y={0} width={size * COLS} height={size * ROWS} fit="fill" />
            </Group>
          </Group>
        </Canvas>
      </View>
    </GestureDetector>
  );
}
