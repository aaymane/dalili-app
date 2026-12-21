import type { LucideIcon } from 'lucide-react-native';
import { useEffect, type ReactNode } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';

import { IconTile } from '@/components/ui/IconTile';
import { Text } from '@/components/ui/Text';
import { EASE_OUT, rise } from '@/theme/motion';
import { makeStyles, useTheme } from '@/theme/scheme';
import { aurora, radius, type Tone } from '@/theme/tokens';

const W = 220;

/** Rien à montrer pour l'instant : l'icône se lève sur un petit horizon, une phrase dit quoi faire. */
export function EmptyState({ icon, tone = 'blue', title, text, children }: { icon: LucideIcon; tone?: Tone; title?: string; text?: string; children?: ReactNode }) {
  const { c } = useTheme();
  const styles = useStyles();
  const reduce = useReducedMotion();
  const up = useSharedValue(reduce ? 1 : 0);
  useEffect(() => {
    if (!reduce) up.set(withDelay(120, withTiming(1, { duration: 800, easing: EASE_OUT })));
  }, [reduce, up]);
  const sun = useAnimatedStyle(() => ({ opacity: up.get(), transform: [{ translateY: (1 - up.get()) * 34 }] }));
  return (
    <Animated.View entering={rise()} style={styles.card}>
      <View style={styles.scene}>
        <View style={styles.clip}>
          <Animated.View style={sun}>
            <IconTile icon={icon} tone={tone} size={56} radius={19} />
          </Animated.View>
        </View>
        <Svg width={W} height={24}>
          <Defs>
            <LinearGradient id="bord" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor={aurora.glacier} stopOpacity={0} />
              <Stop offset="0.42" stopColor={c.electric} stopOpacity={0.9} />
              <Stop offset="0.58" stopColor={aurora.dawn} />
              <Stop offset="1" stopColor={aurora.glacier} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Path d={`M 0 22 Q ${W / 2} -16 ${W} 22`} stroke="url(#bord)" strokeWidth={2} fill="none" />
        </Svg>
      </View>
      {title ? (
        <Text variant="h3" align="center">
          {title}
        </Text>
      ) : null}
      {text ? (
        <Text variant="small" color={c.subtle} align="center" style={{ maxWidth: 300 }}>
          {text}
        </Text>
      ) : null}
      {children ? <View style={{ alignSelf: 'stretch', marginTop: 10 }}>{children}</View> : null}
    </Animated.View>
  );
}

const useStyles = makeStyles(({ c, shadow }) => ({
  card: { alignItems: 'center', gap: 6, paddingHorizontal: 20, paddingTop: 22, paddingBottom: 24, borderRadius: radius.xl, backgroundColor: c.card, ...shadow.sm },
  scene: { alignItems: 'center', marginBottom: 4 },
  // L'icône se lève de derrière la ligne : coupée au ras de l'horizon.
  clip: { height: 60, overflow: 'hidden', justifyContent: 'flex-start' },
}));
