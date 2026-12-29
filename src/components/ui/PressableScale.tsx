import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { haptics } from '@/lib/haptics';
import { motion } from '@/theme/tokens';

const APressable = Animated.createAnimatedComponent(Pressable);

type Props = Omit<PressableProps, 'style'> & {
  style?: StyleProp<ViewStyle>;
  /** Échelle au toucher (0.96 par défaut). */
  scaleTo?: number;
  haptic?: 'tap' | 'press' | 'select' | false;
  /** Pâlit quand il est désactivé (oui par défaut ; non si le composant montre lui-même cet état). */
  dim?: boolean;
};

/** Pressable avec ressort + retour haptique : la base de tous les éléments cliquables. */
export function PressableScale({ style, scaleTo = 0.96, haptic = 'tap', dim = true, onPressIn, onPressOut, onPress, disabled, ...rest }: Props) {
  const scale = useSharedValue(1);
  const aStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return (
    <APressable
      accessibilityRole="button"
      disabled={disabled}
      onPressIn={(e) => {
        scale.set(withSpring(scaleTo, motion.spring));
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        scale.set(withSpring(1, motion.springLiquid));
        onPressOut?.(e);
      }}
      onPress={(e) => {
        if (haptic) haptics[haptic]();
        onPress?.(e);
      }}
      style={[style, aStyle, disabled && dim && { opacity: 0.5 }]}
      {...rest}
    />
  );
}
