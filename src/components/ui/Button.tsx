import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, type ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { Plane } from '@/components/icons';
import { TouchLight, useTouchLight } from '@/components/motion/TouchLight';
import { useIsRTL } from '@/i18n';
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

  const content = loading ? (
    <View style={[styles.inner, { height: h, minWidth: 120 }]}>{reduce ? <ActivityIndicator color={textColor} /> : <Flight color={textColor} />}</View>
  ) : (
    <View style={[styles.inner, { height: h, paddingHorizontal: size === 'sm' ? 14 : 22 }, tile && styles.withTile]}>
      {iconLeft}
      <Text variant="button" color={textColor} numberOfLines={tile ? 2 : 1} adjustsFontSizeToFit={!tile} minimumFontScale={0.8} style={[size === 'sm' && { fontSize: 13 }, tile && { flex: 1 }]}>
        {label}
      </Text>
      {tile ? (
        <Animated.View style={[styles.tile, forward]}>
          <Svg width={TILE} height={TILE} viewBox="0 0 42 42" style={StyleSheet.absoluteFill}>
            <Path d="M13 1H29L41 13V29L29 41H13L1 29V13Z" fill={variant === 'white' || variant === 'secondary' ? c.electricSoft : 'rgba(255,255,255,0.18)'} />
          </Svg>
          {icon}
        </Animated.View>
      ) : (
        // Les icônes sont dessinées en blanc : sur le gris d'un bouton éteint, elles disparaîtraient. Il n'en a pas besoin.
        off && solid ? null : icon
      )}
    </View>
  );

  return (
    <PressableScale
      onPress={onPress}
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
        {solid && !off ? <LinearGradient colors={variant === 'danger' ? ['#F87171', c.danger] : (accent ?? gradients.electric)} start={{ x: 0.5, y: 0 }} end={{ x: 0.5, y: 1 }} style={StyleSheet.absoluteFill} /> : null}
        {off ? null : <TouchLight light={light} color={variant === 'white' || variant === 'secondary' || variant === 'ghost' ? '#8FB1FF' : '#DDF1FF'} />}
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
  tile: { width: TILE, height: TILE, alignItems: 'center', justifyContent: 'center' },
  horizon: { boxShadow: 'inset 0px 1px 1px rgba(255,255,255,0.50), inset 0px -9px 14px -7px rgba(190,222,255,0.85), inset 0px -1px 1px rgba(255,255,255,0.35)' },
  secondary: { backgroundColor: c.card, borderWidth: 1, borderColor: c.line },
  // Un vrai blanc dans les deux thèmes (bouton posé sur une photo ou un fond nuit).
  white: { backgroundColor: lightPalette.white, ...shadow.sm },
  glass: { backgroundColor: 'rgba(168,199,255,0.12)', borderWidth: 1, borderColor: 'rgba(168,199,255,0.26)' },
}));

