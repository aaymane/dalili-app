import { useEffect, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { FadeIn, interpolate, useAnimatedReaction, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { Button } from '@/components/ui/Button';
import { ChevronRight } from '@/components/ui/DirIcons';
import { PressableScale } from '@/components/ui/PressableScale';
import { RingPortrait } from '@/components/ui/RingPortrait';
import { Text } from '@/components/ui/Text';
import type { Mentor } from '@/data/types';
import { useIsRTL, useT } from '@/i18n';
import { haptics } from '@/lib/haptics';
import { makeStyles } from '@/theme/scheme';
import { aurora, motion } from '@/theme/tokens';

import { bookMentor, openMentor } from '../book';
import { useMoments } from '../hooks';
import type { Pick3 } from '../match';
import { specialtyLabel } from '../specialties';
import { avatarTone } from '../tone';
import { KeepButton } from './KeepButton';
import { Moments } from './Moments';
import { useReasonLabel, useWhy } from './useReasonLabel';

const FACE = 136;
const STAGE = 176;
/** De combien un visage descend quand il s'éloigne du centre : la courbe de l'horizon. */
const FALL = 40;
const TOP = 8;
/** Taille d'un visage sur le côté. */
const SIDE = 0.54;

/** Place d'un visage autour du centre (0 = au centre). À trois, on tourne en rond : il y a toujours un voisin de chaque côté. */
const around = (i: number, pos: number, n: number) => {
  'worklet';
  const rel = i - pos;
  return n < 3 ? rel : rel - n * Math.round(rel / n);
};

function Face({ m, i, n, pos, spread, dir, front, onPress }: { m: Mentor; i: number; n: number; pos: SharedValue<number>; spread: number; dir: number; front: boolean; onPress: () => void }) {
  const t = useT();
  const { width } = useWindowDimensions();
  const name = `${m.firstName} ${m.lastName}`.trim();
  const place = useAnimatedStyle(() => {
    const rel = around(i, pos.get(), n);
    const far = Math.abs(rel);
    return {
      zIndex: far < 0.5 ? 2 : 1,
      // Au passage d'un bord à l'autre (1,5), le visage est déjà invisible.
      opacity: interpolate(far, [0, 1, 1.42], [1, 0.72, 0], 'clamp'),
      transform: [{ translateX: rel * spread * dir }, { translateY: far * far * FALL }, { scale: interpolate(far, [0, 1, 1.5], [1, SIDE, 0.4], 'clamp') }],
    };
  });
  return (
    <Animated.View style={[local.face, { left: (width - FACE) / 2 }, place]}>
      <PressableScale onPress={onPress} haptic={front ? 'tap' : false} accessibilityLabel={t(front ? 'choose.openA11y' : 'choose.showA11y', { name })}>
        <RingPortrait name={name} uri={m.avatarUrl} cacheKey={m.avatarPath} size={FACE} color={avatarTone(name)} />
      </PressableScale>
    </Animated.View>
  );
}

/**
 * Trois mentors pour toi, posés sur l'horizon. Le doigt les fait tourner et les mots suivent ; personne n'est rejeté,
 * on revient autant qu'on veut. Sous celui du centre : pourquoi lui, et ses prochains moments, réservables d'un appui.
 */
export function MentorTrio({ list, topic }: { list: Pick3[]; topic?: string }) {
  const t = useT();
  const styles = useStyles();
  const rtl = useIsRTL();
  const reduce = useReducedMotion();
  const { width } = useWindowDimensions();
  const label = useReasonLabel();
  const why = useWhy();
  const moments = useMoments(list.map((x) => x.m.id));
  const n = list.length;
  const dir = rtl ? -1 : 1;
  const spread = Math.min(width * 0.36, 168);
  const pos = useSharedValue(0);
  const from = useSharedValue(0);
  const [at, setAt] = useState(0);

  // Un autre besoin, d'autres visages : on repart du premier.
  const ids = list.map((x) => x.m.id).join();
  const [shownIds, setShownIds] = useState(ids);
  if (shownIds !== ids) {
    setShownIds(ids);
    setAt(0);
  }
  useEffect(() => pos.set(0), [ids, pos]);

  const show = (i: number) => {
    setAt(i);
    haptics.select();
  };
  // Les mots changent quand un visage devient le plus proche du centre, pas à la fin du geste.
  useAnimatedReaction(
    () => ((Math.round(pos.get()) % n) + n) % n,
    (now, before) => {
      if (before !== null && now !== before) scheduleOnRN(show, now);
    },
  );
  const settle = (to: number, velocity = 0) => {
    'worklet';
    pos.set(reduce ? withTiming(to, { duration: 160 }) : withSpring(to, { ...motion.springSoft, velocity }));
  };
  const pan = Gesture.Pan()
    .enabled(n > 1)
    .activeOffsetX([-12, 12])
    .failOffsetY([-14, 14])
    .onStart(() => from.set(pos.get()))
    .onUpdate((e) => {
      const next = from.get() - (e.translationX * dir) / spread;
      // À deux, les bouts résistent ; à trois, ça tourne.
      pos.set(n < 3 ? Math.max(-0.25, Math.min(n - 0.75, next)) : next);
    })
    .onEnd((e) => {
      const v = (-e.velocityX * dir) / spread;
      const base = Math.round(from.get());
      const to = Math.max(base - 1, Math.min(base + 1, Math.round(pos.get() + v * 0.18)));
      settle(n < 3 ? Math.max(0, Math.min(n - 1, to)) : to, v);
    });

  const item = list[Math.min(at, n - 1)];
  if (!item) return null;
  const { m, match } = item;
  const name = `${m.firstName} ${m.lastName}`.trim();
  const first = why(item.why, m.specialties);
  const also = match.reasons.filter((r) => r !== item.why && r.kind !== 'free').slice(0, 2).map(label);
  const dates = moments[m.id];
  const subject = topic ?? (item.why?.kind === 'topic' ? specialtyLabel(item.why.topic) : undefined);
  const press = (i: number) => (i === at ? openMentor(list[i].m.id) : settle(Math.round(pos.get()) + Math.round(around(i, Math.round(pos.get()), n))));
  const arcY = TOP + FACE / 2;
  const drop = FALL * (width / 2 / spread) ** 2;
  return (
    <View>
      <GestureDetector gesture={pan}>
        <View style={{ height: STAGE }}>
          <Svg width={width} height={STAGE} style={StyleSheet.absoluteFill} pointerEvents="none">
            <Path d={`M0 ${arcY + drop} Q${width / 2} ${arcY - drop} ${width} ${arcY + drop}`} stroke={aurora.glacier} strokeOpacity={0.3} strokeWidth={1} fill="none" />
          </Svg>
          {list.map((x, i) => (
            <Face key={x.m.id} m={x.m} i={i} n={n} pos={pos} spread={spread} dir={dir} front={i === at} onPress={() => press(i)} />
          ))}
        </View>
      </GestureDetector>
      <Animated.View key={m.id} entering={FadeIn.duration(220)} style={styles.words} accessibilityLiveRegion="polite">
        <PressableScale scaleTo={0.985} onPress={() => openMentor(m.id)} style={{ alignItems: 'center', gap: 2 }} accessibilityLabel={t('choose.openA11y', { name })}>
          <View style={styles.name}>
            <Text variant="title" color="#fff" numberOfLines={1}>
              {name}
            </Text>
            <ChevronRight size={20} color="rgba(255,255,255,0.7)" />
          </View>
          <Text variant="small" color="rgba(255,255,255,0.84)" numberOfLines={1}>
            {[m.headline, m.city].filter(Boolean).join(' · ')}
          </Text>
        </PressableScale>
        <View style={styles.why}>
          {first ? (
            <Text variant="h3" color={aurora.glacier} align="center" numberOfLines={2}>
              {first}
            </Text>
          ) : null}
          {also.length ? (
            <Text variant="small" color="rgba(255,255,255,0.84)" align="center" numberOfLines={1}>
              {also.join(' · ')}
            </Text>
          ) : null}
        </View>
        <View style={styles.when}>
          {!m.availableThisWeek ? (
            <Text variant="small" color="rgba(255,255,255,0.84)" align="center">
              {t('mentors.tile.full')}
            </Text>
          ) : dates?.length ? (
            <Moments mentor={m} dates={dates} topic={subject} />
          ) : dates ? (
            <Text variant="small" color="rgba(255,255,255,0.84)" align="center">
              {t('choose.propose', { name: m.firstName })}
            </Text>
          ) : null}
        </View>
        <View style={styles.actions}>
          <Button
            label={m.availableThisWeek ? t('mentors.profile.book') : t('choose.seeProfile')}
            variant="white"
            full={false}
            style={{ flex: 1 }}
            onPress={() => (m.availableThisWeek ? bookMentor(m.id, { topic: subject }) : openMentor(m.id))}
          />
          <KeepButton id={m.id} name={m.firstName} framed />
        </View>
      </Animated.View>
    </View>
  );
}

const local = StyleSheet.create({ face: { position: 'absolute', top: TOP, width: FACE, height: FACE } });

const useStyles = makeStyles(() => ({
  words: { paddingHorizontal: 20, gap: 14 },
  name: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  // Hauteurs réservées : changer de mentor ne fait bouger ni les moments, ni le bouton.
  why: { minHeight: 46, gap: 2, justifyContent: 'center' },
  when: { minHeight: 62, justifyContent: 'center' },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
}));
