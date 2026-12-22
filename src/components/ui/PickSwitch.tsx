import { LinearGradient } from 'expo-linear-gradient';
import { Check, Plus } from 'lucide-react-native';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';

import { useIsRTL } from '@/i18n';
import { useTheme } from '@/theme/scheme';
import { motion, tactile } from '@/theme/tokens';

import { PressableScale } from './PressableScale';

const W = 68;
const H = 36;
const DOT = 28;

/** L'interrupteur creusé : un bouton de nacre qui glisse, et le turquoise qui dit « gardé ». */
export function PickSwitch({ on, onChange, accessibilityLabel }: { on: boolean; onChange: (on: boolean) => void; accessibilityLabel: string }) {
  const { c, scheme } = useTheme();
  const reduce = useReducedMotion();
  const rtl = useIsRTL();
  const k = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    k.set(reduce ? withTiming(on ? 1 : 0, { duration: 120 }) : withSpring(on ? 1 : 0, motion.spring));
  }, [on, reduce, k]);
  const fill = useAnimatedStyle(() => ({ opacity: interpolate(k.get(), [0, 1], [0, 1], 'clamp') }));
  const dot = useAnimatedStyle(() => ({ transform: [{ translateX: k.get() * (W - DOT - 8) * (rtl ? -1 : 1) }] }));
  const tick = useAnimatedStyle(() => ({ opacity: interpolate(k.get(), [0.5, 1], [0, 1], 'clamp') }));
  const plus = useAnimatedStyle(() => ({ opacity: interpolate(k.get(), [0, 0.5], [1, 0], 'clamp') }));
  return (
    <PressableScale onPress={() => onChange(!on)} haptic="select" hitSlop={6} scaleTo={0.95} accessibilityRole="switch" accessibilityState={{ checked: on }} accessibilityLabel={accessibilityLabel}>
      <View style={[styles.track, { backgroundColor: c.fill }]}>
        <Animated.View style={[StyleSheet.absoluteFill, fill]}>
          <LinearGradient colors={[tactile.turquoise.face[1], tactile.turquoise.face[0]]} style={StyleSheet.absoluteFill} />
        </Animated.View>
        <View style={[StyleSheet.absoluteFill, styles.well]} />
        <Animated.View style={[styles.dot, { backgroundColor: scheme === 'dark' ? '#E9EFFB' : '#FFFFFF' }, dot]}>
          <Animated.View style={[styles.icon, plus]}>
            <Plus size={16} color="#69719A" strokeWidth={2.6} />
          </Animated.View>
          <Animated.View style={[styles.icon, tick]}>
            <Check size={16} color={tactile.turquoise.face[1]} strokeWidth={3} />
          </Animated.View>
        </Animated.View>
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  track: { width: W, height: H, borderRadius: H / 2, overflow: 'hidden', justifyContent: 'center', paddingHorizontal: 4 },
  well: { borderRadius: H / 2, boxShadow: 'inset 0px 2px 5px rgba(8,20,70,0.24), inset 0px -1px 1px rgba(255,255,255,0.5)' },
  dot: { width: DOT, height: DOT, borderRadius: DOT / 2, alignItems: 'center', justifyContent: 'center', boxShadow: '0px 3px 6px rgba(8,20,70,0.30), inset 0px -2px 3px rgba(20,38,110,0.12)' },
  icon: { position: 'absolute' },
});
