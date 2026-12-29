import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient as SvgGradient, Path, Stop } from 'react-native-svg';

import { Plane } from '@/components/icons';
import { TouchLight, useTouchLight } from '@/components/motion/TouchLight';
import { useIsRTL } from '@/i18n';
import { mix } from '@/lib/color';
import { EASE_IN_OUT, EASE_OUT } from '@/theme/motion';
import { makeStyles, useTheme } from '@/theme/scheme';
import { lightPalette } from '@/theme/tokens';

import { PressableScale } from './PressableScale';
import { Text } from './Text';

type Variant = 'primary' | 'secondary' | 'dark' | 'ghost' | 'white' | 'glass' | 'danger';

type Props = {
  label: string;
  onPress?: () => void;
  variant?: Variant;
  size?: 'lg' | 'md' | 'sm';
  /** Où mène le bouton. En grand, elle se pose dans l'octogone du monogramme, au bout du bouton. */
  icon?: ReactNode;
  iconLeft?: ReactNode;
  loading?: boolean;
  disabled?: boolean;
  /** Couleur d'accent (rôle) — remplace le bleu électrique pour la variante primary. */
  accent?: readonly [string, string];
  style?: StyleProp<ViewStyle>;
  full?: boolean;
};

const heights = { lg: 58, md: 46, sm: 36 };
const TILE = 42;
/** L'octogone du monogramme, angles adoucis. */
const LENS = 'M15.2 2H26.8Q29 2 30.6 3.6L38.4 11.4Q40 13 40 15.2V26.8Q40 29 38.4 30.6L30.6 38.4Q29 40 26.8 40H15.2Q13 40 11.4 38.4L3.6 30.6Q2 29 2 26.8V15.2Q2 13 3.6 11.4L11.4 3.6Q13 2 15.2 2Z';
/** Une couleur d'action devient une matière : claire en haut, dense en bas. */
const depthOf = ([a, b]: readonly [string, string]) => [mix(a, '#FFFFFF', 0.2), mix(a, b, 0.6), mix(b, '#0A1A8E', 0.14)] as const;

/**
 * Le bouton de DALILI : une matière bleue avec l'horizon au bord du bas. Sous le doigt, la lumière naît à l'endroit
 * touché et l'octogone avance vers sa destination. En attente, un avion traverse le bouton.
 */
export function Button({ label, onPress, variant = 'primary', size = 'lg', icon, iconLeft, loading, disabled, accent, style, full = true }: Props) {
  const { c, gradients } = useTheme();
  const styles = useStyles();
  const rtl = useIsRTL();
  const reduce = useReducedMotion();
  const { light, handlers } = useTouchLight();
  const h = heights[size];
  const solid = variant === 'primary' || variant === 'danger';
  const off = disabled && !loading;
  // « white » reste un bouton blanc à texte foncé dans les deux thèmes (posé sur une photo ou un fond nuit).
  const textColor = off && solid ? c.muted : variant === 'white' ? lightPalette.navy : variant === 'secondary' ? c.navy : variant === 'ghost' ? c.electric : c.onAccent;
  const tile = !!icon && size === 'lg' && !off;
  const forward = useAnimatedStyle(() => ({ transform: [{ translateX: reduce ? 0 : light.on.get() * (rtl ? -4 : 4) }] }));
  // À l'appui, la flèche s'envole par l'avant et une autre arrive par l'arrière.
  const go = useSharedValue(0);
  const out = useAnimatedStyle(() => ({ transform: [{ translateX: go.get() * (rtl ? -TILE : TILE) }] }));
  const back = useAnimatedStyle(() => ({ transform: [{ translateX: (go.get() - 1) * (rtl ? -TILE : TILE) }] }));
  const fly = () => {
    if (!tile || reduce) return;
    go.set(0);
    go.set(withTiming(1, { duration: 460, easing: EASE_OUT }));
  };
  // Un reflet traverse le verre une fois, quand le bouton devient prêt.
  const [width, setWidth] = useState(0);
  const shine = useSharedValue(0);
  const ready = solid && size === 'lg' && !off && !loading;
  useEffect(() => {
    if (!ready || reduce) return;
    shine.set(0);
    shine.set(withDelay(420, withTiming(1, { duration: 1100, easing: EASE_IN_OUT })));
  }, [ready, reduce, shine]);
  const glint = useAnimatedStyle(() => ({ opacity: interpolate(shine.get(), [0, 0.1, 0.9, 1], [0, 1, 1, 0]), transform: [{ translateX: -90 + shine.get() * (width + 180) }, { skewX: '-22deg' }] }));

  const content = loading ? (
    <View style={[styles.inner, { height: h, minWidth: 120 }]}>{reduce ? <ActivityIndicator color={textColor} /> : <Flight color={textColor} />}</View>
  ) : (
    <View style={[styles.inner, { height: h, paddingHorizontal: size === 'sm' ? 14 : 22 }, tile && styles.withTile]}>
      {iconLeft}
      <Text variant="button" color={textColor} numberOfLines={tile ? 2 : 1} adjustsFontSizeToFit minimumFontScale={0.8} style={[size === 'sm' && { fontSize: 13 }, tile && { flex: 1 }]}>
        {label}
      </Text>
      {tile ? (
        <Animated.View style={[styles.tile, forward]}>
          <Svg width={TILE} height={TILE} viewBox="0 0 42 42" style={StyleSheet.absoluteFill}>
            <Defs>
              <SvgGradient id="lens" x1="0.15" y1="0" x2="0.85" y2="1">
                <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.55} />
                <Stop offset="0.5" stopColor="#FFFFFF" stopOpacity={0.14} />
                <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0.32} />
              </SvgGradient>
              <SvgGradient id="lensEdge" x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0" stopColor="#FFFFFF" stopOpacity={1} />
                <Stop offset="0.45" stopColor="#FFFFFF" stopOpacity={0.12} />
                <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0.85} />
              </SvgGradient>
            </Defs>
            <Path d={LENS} fill={variant === 'white' || variant === 'secondary' ? c.electricSoft : 'url(#lens)'} stroke="url(#lensEdge)" strokeWidth={1.1} />
          </Svg>
          <Animated.View style={[styles.tileIcon, out]}>{icon}</Animated.View>
          <Animated.View style={[styles.tileIcon, back]}>{icon}</Animated.View>
        </Animated.View>
      ) : (
        // Les icônes sont dessinées en blanc : sur le gris d'un bouton éteint, elles disparaîtraient. Il n'en a pas besoin.
        off && solid ? null : icon
      )}
    </View>
  );

  return (
    <PressableScale
      onPress={() => {
        fly();
        onPress?.();
      }}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      disabled={disabled || loading}
      dim={false}
      haptic="press"
      scaleTo={0.975}
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled, busy: !!loading }}
      {...handlers}
      style={[{ alignSelf: full ? 'stretch' : 'flex-start' }, { borderRadius: h / 2 }, solid && !off && size !== 'sm' && styles.lift, solid && !off && accent ? { shadowColor: accent[1] } : null, off && !solid && { opacity: 0.45 }, style]}>
      <View
        style={[
          styles.base,
          { borderRadius: h / 2 },
          solid && off && { backgroundColor: c.fill },
          variant === 'secondary' && styles.secondary,
          variant === 'white' && styles.white,
          variant === 'dark' && { backgroundColor: c.navyInk },
          variant === 'glass' && styles.glass,
        ]}>
        {solid && !off ? <LinearGradient colors={depthOf(variant === 'danger' ? ['#F87171', c.danger] : (accent ?? gradients.electric))} locations={[0, 0.5, 1]} start={{ x: 0.5, y: 0 }} end={{ x: 0.5, y: 1 }} style={StyleSheet.absoluteFill} /> : null}
        {off ? null : <TouchLight light={light} color={variant === 'white' || variant === 'secondary' || variant === 'ghost' ? '#8FB1FF' : '#DDF1FF'} />}
        {/* L'aube : une lueur chaude au centre du bord bas, comme le soleil derrière la Terre. */}
        {ready ? (
          <View pointerEvents="none" style={styles.dawn}>
            <LinearGradient colors={['rgba(255,196,160,0)', 'rgba(255,206,176,0.95)', 'rgba(255,196,160,0)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
          </View>
        ) : null}
        {ready ? (
          <Animated.View pointerEvents="none" style={[styles.glint, glint]}>
            <LinearGradient colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.42)', 'rgba(255,255,255,0)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
          </Animated.View>
        ) : null}
        {/* L'horizon : une arête claire en haut, l'aube prise dans l'épaisseur du bas. */}
        {solid && !off ? <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.horizon, { borderRadius: h / 2 }]} /> : null}
        {content}
      </View>
    </PressableScale>
  );
}

/** L'attente : l'avion traverse le bouton en laissant sa traînée. La boucle ne vit que pendant le chargement. */
function Flight({ color }: { color: string }) {
  const p = useSharedValue(0);
  const rtl = useIsRTL();
  useEffect(() => {
    p.set(withRepeat(withTiming(1, { duration: 1300, easing: Easing.inOut(Easing.quad) }), -1));
  }, [p]);
  const fly = useAnimatedStyle(() => ({
    opacity: interpolate(p.get(), [0, 0.18, 0.8, 1], [0, 1, 1, 0]),
    transform: [{ translateX: interpolate(p.get(), [0, 1], rtl ? [44, -44] : [-44, 44]) }, { scaleX: rtl ? -1 : 1 }],
  }));
  return (
    <Animated.View style={[flight.row, fly]}>
      <View style={[flight.trail, { backgroundColor: color, opacity: 0.25, width: 14 }]} />
      <View style={[flight.trail, { backgroundColor: color, opacity: 0.55, width: 10 }]} />
      <View style={{ transform: [{ rotate: '90deg' }] }}>
        <Plane size={20} color={color} fill={color} />
      </View>
    </Animated.View>
  );
}
const flight = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center', gap: 3, direction: 'ltr' }, trail: { height: 2, borderRadius: 1 } });

const useStyles = makeStyles(({ c, shadow }) => ({
  base: { overflow: 'hidden' },
  lift: { ...shadow.glow, shadowOpacity: 0.28, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 6, backgroundColor: c.electric },
  inner: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  withTile: { justifyContent: 'space-between', paddingStart: 24, paddingEnd: 8 },
  tile: { width: TILE, height: TILE, overflow: 'hidden' },
  tileIcon: { position: 'absolute', left: 0, top: 0, width: TILE, height: TILE, alignItems: 'center', justifyContent: 'center' },
  dawn: { position: 'absolute', left: '18%', right: '18%', bottom: 0, height: 1.5 },
  glint: { position: 'absolute', left: 0, top: -6, bottom: -6, width: 60 },
  horizon: { boxShadow: 'inset 0px 1px 1px rgba(255,255,255,0.50), inset 0px -9px 14px -7px rgba(190,222,255,0.85), inset 0px -1px 1px rgba(255,255,255,0.35)' },
  secondary: { backgroundColor: c.card, borderWidth: 1, borderColor: c.line },
  // Un vrai blanc dans les deux thèmes (bouton posé sur une photo ou un fond nuit).
  white: { backgroundColor: lightPalette.white, ...shadow.sm },
  glass: { backgroundColor: 'rgba(168,199,255,0.12)', borderWidth: 1, borderColor: 'rgba(168,199,255,0.26)' },
}));

