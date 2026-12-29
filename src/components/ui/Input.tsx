import { Eye, EyeOff } from '@/components/icons';
import { useEffect, useState, type ComponentRef, type ReactNode, type Ref } from 'react';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';

import { useIsRTL, useT } from '@/i18n';
import { makeStyles, useTheme } from '@/theme/scheme';
import { aurora, fonts, nightGlass, radius } from '@/theme/tokens';

import { PressableScale } from './PressableScale';
import { Text } from './Text';

type Props = TextInputProps & {
  label?: string;
  icon?: ReactNode;
  right?: ReactNode;
  error?: string | null;
  dark?: boolean;
  /** Champ de verre, sur un fond de nuit. */
  glass?: boolean;
  multiline?: boolean;
  ref?: Ref<ComponentRef<typeof TextInput>>;
};

/** Champ de saisie : label au-dessus de la valeur (style du prototype), bordure animée au focus. Un mot de passe a son œil. */
export function Input({ label, icon, right, error, dark, glass, multiline, style, onFocus, onBlur, ref, secureTextEntry, ...rest }: Props) {
  const { c } = useTheme();
  const styles = useStyles();
  const t = useT();
  const rtl = useIsRTL();
  const [focused, setFocused] = useState(false);
  const [shown, setShown] = useState(false);
  const EyeIcon = shown ? EyeOff : Eye;
  const border = useAnimatedStyle(() => ({
    borderColor: withTiming(error ? c.danger : focused ? c.electric : dark ? 'transparent' : glass ? 'rgba(168,199,255,0.22)' : c.line, { duration: 180 }),
  }));
  // Le champ s'allume quand on y entre ; une erreur le secoue une fois, brièvement.
  const halo = useAnimatedStyle(() => ({ opacity: withTiming(focused || error ? 1 : 0, { duration: 220 }) }));
  const shake = useSharedValue(0);
  useEffect(() => {
    if (error) shake.set(withSequence(...[6, -5, 3, 0].map((v) => withTiming(v, { duration: 60, reduceMotion: ReduceMotion.System }))));
  }, [error, shake]);
  const move = useAnimatedStyle(() => ({ transform: [{ translateX: shake.get() }] }));
  return (
    <Animated.View style={[{ gap: 6 }, move]}>
      <Animated.View pointerEvents="none" style={[styles.halo, glass && { borderRadius: radius.xl, height: 64 }, multiline && { minHeight: 110 }, { boxShadow: `0px 0px 0px 4px ${error ? c.danger : c.electric}2E` }, halo]} />
      <Animated.View style={[styles.box, glass && styles.glass, multiline && { minHeight: 110, alignItems: 'flex-start', paddingTop: 12 }, border]}>
        {icon && <View style={[styles.icon, glass && { backgroundColor: 'rgba(168,199,255,0.18)' }, multiline && { marginTop: 2 }]}>{icon}</View>}
        <View style={{ flex: 1 }}>
          {label ? (
            <Text variant="overline" color={glass ? aurora.ice : c.muted} style={{ fontSize: 10, marginBottom: 1 }}>
              {label}
            </Text>
          ) : null}
          <TextInput
            ref={ref}
            placeholderTextColor={glass ? 'rgba(221,232,255,0.72)' : c.muted}
            multiline={multiline}
            onFocus={(e) => {
              setFocused(true);
              onFocus?.(e);
            }}
            onBlur={(e) => {
              setFocused(false);
              onBlur?.(e);
            }}
            style={[styles.input, { textAlign: rtl ? 'right' : 'left' }, multiline && { textAlignVertical: 'top', minHeight: 70 }, style]}
            {...rest}
            secureTextEntry={secureTextEntry && !shown}
          />
        </View>
        {secureTextEntry ? (
          <PressableScale haptic="select" onPress={() => setShown((v) => !v)} style={styles.eye} accessibilityLabel={t(shown ? 'common.hidePassword' : 'common.showPassword')}>
            <EyeIcon size={19} color={glass ? aurora.ice : c.muted} />
          </PressableScale>
        ) : null}
        {right}
      </Animated.View>
      {error ? (
        <Text variant="small" color={dark ? '#FFB4B4' : c.danger} style={{ marginStart: 6 }} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
    </Animated.View>
  );
}

const useStyles = makeStyles(({ c }) => ({
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 58,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.lg,
    backgroundColor: c.card,
    borderWidth: 1.5,
  },
  glass: { ...nightGlass, borderRadius: radius.xl, minHeight: 64 },
  halo: { ...StyleSheet.absoluteFill, bottom: undefined, height: 58, borderRadius: radius.lg },
  icon: { width: 34, height: 34, borderRadius: 11, backgroundColor: c.electricSoft, alignItems: 'center', justifyContent: 'center' },
  eye: { width: 44, height: 44, marginEnd: -8, marginVertical: -6, alignItems: 'center', justifyContent: 'center' },
  input: { fontFamily: fonts.body, fontSize: 15, color: c.navy, paddingVertical: 2, outlineStyle: 'none' } as any,
}));
