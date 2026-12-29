import { useEffect } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedProps, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { MicOff, VideoOff } from '@/components/icons';
import { Avatar } from '@/components/ui/Avatar';
import { Text } from '@/components/ui/Text';
import { useIsRTL } from '@/i18n';
import { EASE_IN_OUT } from '@/theme/motion';
import { makeStyles } from '@/theme/scheme';
import { aurora } from '@/theme/tokens';

import type { Face } from './CallParts';

const APath = Animated.createAnimatedComponent(Path);
const ME = 76;
const PEER = 108;
const TOP = 26;

/** Pas encore ouverte, en recherche, reliée, coupée. */
export type LineState = 'off' | 'searching' | 'linked' | 'cut';
export type Person = { name: string; label: string; city?: string | null; color?: string; face?: Face };

/**
 * L'appel, dessiné comme un vol : toi d'un côté, l'autre en face, une ligne entre vos deux villes.
 * Une lumière voyage tant qu'on cherche l'autre ; reliés, la ligne s'allume en entier ; coupée, elle est rompue.
 */
export function CallLine({ me, peer, state, micOn = true, camOn = true }: { me: Person; peer: Person; state: LineState; micOn?: boolean; camOn?: boolean }) {
  const styles = useStyles();
  const rtl = useIsRTL();
  const reduce = useReducedMotion();
  const { width: screen } = useWindowDimensions();
  const width = Math.min(screen - 32, 420);
  const base = TOP + 92 + PEER / 2;
  const x1 = ME / 2 + 16;
  const x2 = width - PEER / 2 - 8;
  const cy = 2 * TOP - base;
  const d = `M ${x1} ${base} Q ${(x1 + x2) / 2} ${cy} ${x2} ${base}`;
  const length = arcLength(x2 - x1, base - cy);
  const comet = length * 0.22;

  const head = useSharedValue(0);
  const lit = useSharedValue(state === 'linked' ? 1 : 0);
  const searching = state === 'searching';
  useEffect(() => {
    lit.set(withTiming(state === 'linked' ? 1 : 0, { duration: reduce ? 0 : 700, easing: EASE_IN_OUT }));
  }, [state, reduce, lit]);
  useEffect(() => {
    if (!searching || reduce) return;
    head.set(0);
    head.set(withRepeat(withTiming(1, { duration: 1900, easing: Easing.inOut(Easing.quad) }), -1));
    return () => cancelAnimation(head);
  }, [searching, reduce, head]);

  const cometProps = useAnimatedProps(() => ({ strokeDashoffset: comet - head.get() * (length + comet) }));
  const litProps = useAnimatedProps(() => ({ strokeDashoffset: length * (1 - lit.get()), opacity: lit.get() > 0.01 ? 1 : 0 }));
  const halo = useAnimatedStyle(() => ({ opacity: lit.get(), transform: [{ scale: 0.9 + lit.get() * 0.1 }] }));

  const broken = `${length * 0.4} ${length * 0.2} ${length * 0.4}`;
  return (
    <View style={{ width, height: base + PEER / 2 + 66, alignSelf: 'center' }}>
      <View style={[{ position: 'absolute' }, rtl && { transform: [{ scaleX: -1 }] }]} pointerEvents="none">
        <Svg width={width} height={base + 4}>
          <Path d={d} stroke={aurora.glacier} strokeOpacity={state === 'cut' ? 0.2 : 0.45} strokeWidth={2} strokeDasharray="1 8" strokeLinecap="round" fill="none" />
          {state === 'cut' ? <Path d={d} stroke={aurora.glacier} strokeWidth={3} strokeDasharray={broken} strokeLinecap="round" fill="none" /> : null}
          {searching ? (
            <>
              <APath d={d} stroke={aurora.glacier} strokeOpacity={0.22} strokeWidth={11} strokeLinecap="round" fill="none" strokeDasharray={`${comet} ${length * 2}`} animatedProps={cometProps} />
              <APath d={d} stroke="#fff" strokeWidth={3} strokeLinecap="round" fill="none" strokeDasharray={`${comet} ${length * 2}`} animatedProps={cometProps} />
            </>
          ) : null}
          <APath d={d} stroke={aurora.dawn} strokeOpacity={0.24} strokeWidth={12} strokeLinecap="round" fill="none" strokeDasharray={`${length} ${length}`} animatedProps={litProps} />
          <APath d={d} stroke={aurora.dawn} strokeWidth={3} strokeLinecap="round" fill="none" strokeDasharray={`${length} ${length}`} animatedProps={litProps} />
        </Svg>
      </View>
      <View style={[styles.person, { start: x1 - 60, top: base - ME / 2 }]}>
        <View>
          <Avatar name={me.name} uri={me.face?.uri} cacheKey={me.face?.cacheKey} size={ME} ring="#fff" />
          {!micOn || !camOn ? (
            <View style={styles.badges}>
              {!micOn ? <Badge icon={<MicOff size={13} color={aurora.abyss} />} /> : null}
              {!camOn ? <Badge icon={<VideoOff size={13} color={aurora.abyss} />} /> : null}
            </View>
          ) : null}
        </View>
        <Name p={me} />
      </View>
      <View style={[styles.person, { start: x2 - 60, top: base - PEER / 2, gap: 16 }]}>
        <View>
          <Animated.View style={[styles.halo, halo]} />
          <Avatar name={peer.name} color={peer.color} uri={peer.face?.uri} cacheKey={peer.face?.cacheKey} size={PEER} ring="#fff" />
        </View>
        <Name p={peer} />
      </View>
    </View>
  );
}

function Badge({ icon }: { icon: React.ReactNode }) {
  const styles = useStyles();
  return <View style={styles.badge}>{icon}</View>;
}

function Name({ p }: { p: Person }) {
  return (
    <View style={{ alignItems: 'center' }}>
      <Text variant="smallStrong" color="#fff" numberOfLines={1}>
        {p.label}
      </Text>
      {p.city ? (
        <Text variant="caption" color={aurora.glacier} numberOfLines={1}>
          {p.city}
        </Text>
      ) : null}
    </View>
  );
}

/** Longueur d'une courbe de vol de corde `w`, dont le point de contrôle est `h` plus haut. */
export function arcLength(w: number, h: number) {
  const N = 48;
  let sum = 0;
  let px = 0;
  let py = 0;
  for (let i = 1; i <= N; i++) {
    const t = i / N;
    const x = w * t;
    const y = 2 * h * t * (1 - t);
    sum += Math.hypot(x - px, y - py);
    px = x;
    py = y;
  }
  return sum;
}

const useStyles = makeStyles(() => ({
  person: { position: 'absolute', width: 120, alignItems: 'center', gap: 8 },
  halo: { position: 'absolute', top: -9, bottom: -9, start: -9, end: -9, borderRadius: (PEER + 18) / 2, borderWidth: 2, borderColor: aurora.dawn, backgroundColor: 'rgba(255,180,138,0.16)' },
  badges: { position: 'absolute', bottom: -4, end: -8, flexDirection: 'row', gap: 2 },
  badge: { width: 26, height: 26, borderRadius: 13, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
}));
