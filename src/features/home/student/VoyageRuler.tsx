import { Plane } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSequence, withTiming, type SharedValue } from 'react-native-reanimated';

import { Text } from '@/components/ui/Text';
import { useT } from '@/i18n';
import { EASE_OUT } from '@/theme/motion';
import { makeStyles } from '@/theme/scheme';
import { aurora } from '@/theme/tokens';

import type { Voyage } from './voyage';

const TRACK = 40;
/** De combien un trait grandit sous le doigt, et jusqu'à combien de voisins la vague porte. */
const WAVE = 2.4;

/** Un trait de la réglette : il se dresse quand la page approche, comme une vague qui suit le doigt. */
function Tick({ i, pos, x, color, tall }: { i: number; pos: SharedValue<number>; x: number; color: string; tall: boolean }) {
  const style = useAnimatedStyle(() => {
    const near = Math.max(0, 1 - Math.abs(i - pos.get()) / WAVE);
    return { transform: [{ scaleY: (tall ? 1.35 : 1) + near * near * 1.5 }] };
  });
  return <Animated.View style={[{ position: 'absolute', left: x - 1.5, top: TRACK / 2 - 6, width: 3, height: 12, borderRadius: 2, backgroundColor: color }, style]} />;
}

type Props = {
  v: Voyage;
  pos: SharedValue<number>;
  /** La page posée (pour les lecteurs d'écran). */
  idx: number;
  /** Une démarche vient d'être validée : son trait bat une fois quand la coche le touche. */
  beat: number;
  from: string;
  to: string;
  title: string;
  /** Le voyage se lit de droite à gauche en arabe. */
  dir: 1 | -1;
  /** Pose la page demandée (peut être appelée depuis le geste). */
  onSettle: (to: number) => void;
};

/**
 * La réglette du voyage : un trait par étape, de chez toi jusqu'à ta ville. On la glisse au doigt : la Terre tourne,
 * l'avion avance, le jour se lève et la carte change. Blanc : fait. Orange : où tu en es. Pâle : ce qui vient.
 */
export function VoyageRuler({ v, pos, idx, beat, from, to, title, dir, onSettle }: Props) {
  const t = useT();
  const styles = useStyles();
  const [w, setW] = useState(0);
  const n = Math.max(1, v.items.length - 1);
  const xOf = (i: number) => (dir === 1 ? 6 + (i * (w - 12)) / n : w - 6 - (i * (w - 12)) / n);
  // Le vol se termine à la première page où l'avion est posé : c'est là qu'est dessiné l'avion.
  const land = v.flight.findIndex((f) => f >= 1);
  const pulse = useSharedValue(1);
  useEffect(() => {
    if (beat) pulse.set(withSequence(withTiming(1.7, { duration: 120, easing: EASE_OUT }), withDelay(40, withTiming(1, { duration: 320, easing: EASE_OUT }))));
  }, [beat, pulse]);

  const at = (x: number) => {
    'worklet';
    const k = ((x - 6) / Math.max(1, w - 12)) * n;
    return Math.min(n, Math.max(0, dir === 1 ? k : n - k));
  };
  const drag = Gesture.Pan()
    .activeOffsetX([-4, 4])
    .failOffsetY([-16, 16])
    .onUpdate((e) => pos.set(at(e.x)))
    .onEnd(() => onSettle(Math.round(pos.get())));
  const tap = Gesture.Tap().onEnd((e) => onSettle(Math.round(at(e.x))));

  const here = useAnimatedStyle(() => ({ transform: [{ scale: pulse.get() }] }));

  return (
    <View>
      <GestureDetector gesture={Gesture.Exclusive(drag, tap)}>
        <View
          style={styles.track}
          onLayout={(e) => setW(e.nativeEvent.layout.width)}
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel={t('voyage.rulerA11y')}
          accessibilityValue={{ text: t('voyage.at', { n: Math.min(idx + 1, v.items.length), total: v.items.length, title }) }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={(e) => onSettle(Math.min(n, Math.max(0, idx + (e.nativeEvent.actionName === 'increment' ? 1 : -1))))}>
          {w
            ? v.items.map((item, i) => (
                <Tick key={i} i={i} pos={pos} x={xOf(i)} tall={i === v.here} color={i < v.here ? '#FFFFFF' : i === v.here ? aurora.dawn : item.kind === 'custom' ? 'rgba(168,199,255,0.55)' : 'rgba(168,199,255,0.36)'} />
              ))
            : null}
          {w && v.here < v.items.length ? <Animated.View style={[styles.here, { left: xOf(v.here) - 3 }, here]} /> : null}
        </View>
      </GestureDetector>
      <View style={styles.ends}>
        {/* Le jour du vol, sous la première étape qui se fait déjà sur place. */}
        {w && land > 0 && xOf(land) > 96 && xOf(land) < w - 116 ? (
          <Plane size={14} color={land <= v.here ? aurora.dawn : aurora.glacier} style={{ position: 'absolute', top: 2, left: xOf(land) - 7, transform: [{ rotate: dir === 1 ? '45deg' : '-135deg' }] }} />
        ) : null}
        <Text variant="caption" color="rgba(255,255,255,0.84)" numberOfLines={1} style={{ flexShrink: 1 }}>
          {from}
        </Text>
        <Text variant="caption" color="rgba(255,255,255,0.84)" numberOfLines={1} style={{ flexShrink: 1 }}>
          {to}
        </Text>
      </View>
    </View>
  );
}

const useStyles = makeStyles(() => ({
  // La zone du doigt fait 44 px de haut ; les traits, eux, restent fins.
  track: { height: 44, justifyContent: 'center' },
  here: { position: 'absolute', top: TRACK / 2 + 16, width: 6, height: 6, borderRadius: 3, backgroundColor: aurora.dawn },
  ends: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginTop: 2 },
}));
