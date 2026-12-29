import { useId } from 'react';
import { StyleSheet, type GestureResponderEvent } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';

import { EASE_OUT } from '@/theme/motion';

const R = 120;

/** La lumière du doigt : elle naît là où on touche, suit le doigt, puis s'éteint doucement. */
export function useTouchLight() {
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const on = useSharedValue(0);
  const move = (e: GestureResponderEvent) => {
    x.set(e.nativeEvent.locationX);
    y.set(e.nativeEvent.locationY);
  };
  return {
    light: { x, y, on },
    handlers: {
      onPressIn: (e: GestureResponderEvent) => {
        move(e);
        on.set(withTiming(1, { duration: 120, easing: EASE_OUT }));
      },
      onPressOut: () => on.set(withTiming(0, { duration: 460, easing: EASE_OUT })),
      onTouchMove: move,
    },
  };
}

type Light = { x: SharedValue<number>; y: SharedValue<number>; on: SharedValue<number> };

export function TouchLight({ light, color = '#DDF1FF' }: { light: Light; color?: string }) {
  const id = `t${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const style = useAnimatedStyle(() => ({
    opacity: light.on.get(),
    transform: [{ translateX: light.x.get() - R }, { translateY: light.y.get() - R }, { scale: 0.7 + light.on.get() * 0.3 }],
  }));
  return (
    <Animated.View pointerEvents="none" style={[styles.spot, style]}>
      <Svg width={R * 2} height={R * 2}>
        <Defs>
          <RadialGradient id={id} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={color} stopOpacity={0.55} />
            <Stop offset="0.45" stopColor={color} stopOpacity={0.16} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={R} cy={R} r={R} fill={`url(#${id})`} />
      </Svg>
    </Animated.View>
  );
}

const styles = StyleSheet.create({ spot: { position: 'absolute', left: 0, top: 0, width: R * 2, height: R * 2 } });
