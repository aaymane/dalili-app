import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

import { AuroraIcon, type AuroraIconName } from '@/components/icons';
import { EASE_OUT } from '@/theme/motion';

/**
 * L'icône de l'onglet qu'on vient d'ouvrir fait UN geste, le sien : la boussole cherche le nord, la maison ouvre sa
 * porte, les bulles se répondent, la tête salue. Puis elle ne bouge plus.
 */
export function LivingIcon({ name, on, color, cut }: { name: AuroraIconName; on: boolean; color: string; cut: string }) {
  const reduce = useReducedMotion();
  const k = useSharedValue(1);
  useEffect(() => {
    if (!on || reduce) return;
    k.set(0);
    k.set(withTiming(1, { duration: 560, easing: EASE_OUT }));
  }, [on, reduce, k]);
  const body = useAnimatedStyle(() => {
    const v = k.get();
    const up = Math.sin(v * Math.PI);
    if (name === 'Community' || name === 'Messages') return { transform: [{ rotate: `${up * -9}deg` }] };
    if (name === 'Agenda') return { transform: [{ translateY: up * -2 }] };
    return { transform: [{ translateY: 0 }] };
  });
  const detail = useAnimatedStyle(() => {
    const v = k.get();
    const up = Math.sin(v * Math.PI);
    if (name === 'Explore') return { transform: [{ rotate: `${interpolate(v, [0, 1], [-200, 0])}deg` }] };
    if (name === 'Home') return { transform: [{ translateY: 7 }, { scaleY: 0.35 + v * 0.65 }, { translateY: -7 }] };
    if (name === 'Community' || name === 'Messages') return { transform: [{ rotate: `${up * 11}deg` }] };
    if (name === 'Agenda') return { transform: [{ scale: 0.6 + v * 0.4 }] };
    return { transform: [{ translateY: up * 2.4 }] };
  });
  return (
    <View style={styles.box}>
      <Animated.View style={[StyleSheet.absoluteFill, body]}>
        <AuroraIcon name={name} color={color} active cut={cut} part="body" />
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, detail]}>
        <AuroraIcon name={name} color={color} active cut={cut} part="detail" />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({ box: { width: 24, height: 24 } });
