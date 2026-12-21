import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';

import { useIsRTL } from '@/i18n';
import { EASE_IN_OUT } from '@/theme/motion';
import { makeStyles, useTheme } from '@/theme/scheme';
import { radius as radii } from '@/theme/tokens';

/**
 * L'attente : la place exacte de ce qui arrive, traversée par une lueur d'horizon. `index` décale la lueur d'une ligne à
 * l'autre. Mouvement réduit : la forme seule. La boucle vit le temps du chargement, puis disparaît avec lui.
 */
export function Skeleton({ height = 92, radius = radii.xl, index = 0, style, label }: { height?: number; radius?: number; index?: number; style?: StyleProp<ViewStyle>; label?: string }) {
  const { scheme } = useTheme();
  const styles = useStyles();
  const rtl = useIsRTL();
  const reduce = useReducedMotion();
  const [w, setW] = useState(0);
  const k = useSharedValue(0);
  useEffect(() => {
    if (reduce) return;
    k.set(withDelay(index * 110, withRepeat(withSequence(withTiming(1, { duration: 1150, easing: EASE_IN_OUT }), withDelay(350, withTiming(0, { duration: 0 }))), -1)));
  }, [reduce, index, k]);
  const sweep = useAnimatedStyle(() => ({ transform: [{ translateX: (rtl ? -1 : 1) * (-w + k.get() * w * 2) }] }));
  const glow = scheme === 'dark' ? 'rgba(143,208,255,0.12)' : 'rgba(255,255,255,0.85)';
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={[styles.base, { height, borderRadius: radius }, style]} accessible={!!label} accessibilityLabel={label}>
      {reduce || !w ? null : (
        <Animated.View style={[StyleSheet.absoluteFill, sweep]}>
          <LinearGradient colors={['rgba(143,208,255,0)', glow, 'rgba(143,208,255,0)']} start={{ x: 0, y: 0.4 }} end={{ x: 1, y: 0.6 }} style={StyleSheet.absoluteFill} />
        </Animated.View>
      )}
    </View>
  );
}

const useStyles = makeStyles(({ c }) => ({ base: { backgroundColor: c.fill, overflow: 'hidden' } }));
