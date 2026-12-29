import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useDerivedValue, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

import { TouchLight, useTouchLight } from '@/components/motion/TouchLight';
import { EASE_OUT } from '@/theme/motion';
import { useTheme } from '@/theme/scheme';
import { aurora, gradients, radius } from '@/theme/tokens';

import { PressableScale } from './PressableScale';
import { Text } from './Text';

type Props = {
  title: string;
  text?: string;
  /** Reçoit `true` quand la plaque est allumée : l'icône passe au verre clair. */
  icon?: ReactNode | ((lit: boolean) => ReactNode);
  /** Toujours sur la nuit (posée sur la Terre), quel que soit le thème. */
  night?: boolean;
  /** Icône et titre centrés (les pays). */
  center?: boolean;
  selected: boolean;
  onPress: () => void;
  /** `tile` : icône au-dessus (deux par ligne). `row` : icône à gauche, toute la largeur. */
  shape?: 'tile' | 'row';
  /** Petite pastille : le titre seul. */
  pill?: boolean;
  /** Plusieurs réponses possibles. */
  multiple?: boolean;
  right?: ReactNode;
  style?: StyleProp<ViewStyle>;
};

const SPREAD = 760;

/**
 * Une réponse : une plaque de verre, claire le jour, profonde la nuit. Pas de rond à cocher : quand on la choisit, la lumière part
 * du doigt et remplit toute la plaque.
 */
export function GlassChoice({ title, text, icon, selected, onPress, shape = 'tile', pill, center, night, multiple, right, style }: Props) {
  const { c, scheme } = useTheme();
  const day = scheme === 'light' && !night;
  const reduce = useReducedMotion();
  const { light, handlers } = useTouchLight();
  const box = useSharedValue({ w: 0, h: 0 });
  const lit = useDerivedValue(() => withTiming(selected ? 1 : 0, { duration: selected ? 460 : 200, easing: EASE_OUT }));
  // La nappe naît sous le doigt ; déjà choisie à l'arrivée sur l'écran, elle part du centre.
  const fill = useAnimatedStyle(() => {
    const x = light.x.get() || box.get().w / 2;
    const y = light.y.get() || box.get().h / 2;
    return {
      opacity: Math.min(1, lit.get() * 2.4),
      transform: [{ translateX: x - SPREAD / 2 }, { translateY: y - SPREAD / 2 }, { scale: reduce ? 1 : 0.12 + lit.get() * 0.88 }],
    };
  });
  const edge = useAnimatedStyle(() => ({ opacity: lit.get() }));
  const lift = useAnimatedStyle(() => ({ transform: [{ scale: reduce ? 1 : 1 + lit.get() * 0.08 }] }));
  const row = shape === 'row';
  return (
    <PressableScale
      onPress={onPress}
      haptic="select"
      scaleTo={0.97}
      accessibilityRole={multiple ? 'checkbox' : 'radio'}
      accessibilityState={multiple ? { checked: selected } : { selected }}
      accessibilityLabel={[title, text].filter(Boolean).join(', ')}
      {...handlers}
      onLayout={(e) => box.set({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
      style={[styles.plate, day && styles.day, pill ? styles.pill : row ? styles.row : styles.tile, style]}
    >
      <LinearGradient
        pointerEvents="none"
        colors={day ? ['#FFFFFF', '#EEF3FF'] : ['rgba(150,185,255,0.24)', 'rgba(110,150,255,0.09)']}
        start={{ x: 0.1, y: 0 }}
        end={{ x: 0.7, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <Animated.View pointerEvents="none" style={[styles.spread, fill]}>
        <LinearGradient colors={gradients.electric} style={StyleSheet.absoluteFill} />
      </Animated.View>
      <TouchLight light={light} color={day && !selected ? '#8FB1FF' : undefined} />
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, day ? styles.rimDay : styles.rim, pill && styles.round]} />
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.rimLit, pill && styles.round, edge]}>
        {/* Allumée, la plaque est bombée : claire en haut, dense en bas. */}
        <LinearGradient colors={['rgba(255,255,255,0.20)', 'rgba(255,255,255,0.07)', 'rgba(8,26,130,0.16)']} locations={[0, 0.5, 1]} style={[StyleSheet.absoluteFill, { borderRadius: pill ? 27 : radius.xl }]} />
      </Animated.View>
      {icon ? <Animated.View style={[!row && !center && { alignSelf: 'flex-start' }, lift]}>{typeof icon === 'function' ? icon(selected) : icon}</Animated.View> : null}
      <View style={row ? styles.words : styles.wordsTile}>
        <Text variant="bodyStrong" color={day && !selected ? c.navy : '#fff'} align={center ? 'center' : undefined} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.85}>
          {title}
        </Text>
        {text ? (
          <Text variant="caption" color={selected ? aurora.ice : day ? c.subtle : 'rgba(221,232,255,0.8)'} numberOfLines={2}>
            {text}
          </Text>
        ) : null}
      </View>
      {right}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  plate: { borderRadius: radius.xl, overflow: 'hidden', backgroundColor: 'rgba(12,24,64,0.62)' },
  day: { backgroundColor: '#FFFFFF', boxShadow: '0px 10px 22px -8px rgba(36,72,190,0.24), 0px 2px 5px rgba(31,40,80,0.06)' },
  rimDay: { borderRadius: radius.xl, boxShadow: 'inset 0px 1.5px 1px #FFFFFF, inset 0px -8px 14px -9px rgba(92,134,255,0.34), inset 0px 0px 0px 1px rgba(120,150,230,0.18)' },
  tile: { padding: 13, gap: 8, minHeight: 132, justifyContent: 'space-between' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 14, paddingVertical: 12, minHeight: 80 },
  pill: { borderRadius: 27, minHeight: 54, paddingHorizontal: 18, justifyContent: 'center', alignItems: 'center' },
  round: { borderRadius: 27 },
  words: { flex: 1, gap: 3 },
  wordsTile: { gap: 3 },
  spread: { position: 'absolute', left: 0, top: 0, width: SPREAD, height: SPREAD, borderRadius: SPREAD / 2, overflow: 'hidden' },
  rim: { borderRadius: radius.xl, borderCurve: 'continuous', boxShadow: 'inset 0px 1px 0.5px rgba(221,241,255,0.42), inset 0px 0px 0px 1px rgba(168,199,255,0.16)' },
  rimLit: { borderRadius: radius.xl, boxShadow: 'inset 0px 1px 1px rgba(255,255,255,0.7), inset 0px -10px 16px -8px rgba(190,222,255,0.85), inset 0px 0px 0px 1px rgba(255,255,255,0.35)' },
});
