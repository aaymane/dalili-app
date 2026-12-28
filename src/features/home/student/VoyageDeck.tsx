import { router, useLocalSearchParams } from 'expo-router';
import { Check, Undo2 } from 'lucide-react-native';
import { useEffect, useState, type ReactNode } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Extrapolation,
  FadeIn,
  interpolate,
  useAnimatedReaction,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { SpatialCard } from '@/components/material/SpatialCard';
import { ArrowRight } from '@/components/ui/DirIcons';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { CARD_PAD } from '@/features/journey/morph/geometry';
import { closeMorph, devGesture, morphProgress, ms, useMorph } from '@/features/journey/morph/state';
import { StepMorphHeading } from '@/features/journey/morph/StepMorphHeading';
import { useStepMorphSource } from '@/features/journey/morph/useStepMorphSource';
import { useJourneyStore, type JourneyItem } from '@/features/journey/store';
import { useIsRTL, useT } from '@/i18n';
import { daysFromToday, formatDayMonth } from '@/lib/date';
import { haptics } from '@/lib/haptics';
import { EASE_IN_OUT, EASE_OUT, leave, rise } from '@/theme/motion';
import { makeStyles, SchemeContext, useTheme } from '@/theme/scheme';
import { aurora, motion, radius } from '@/theme/tokens';

import { useBrief } from '../brief';

import type { Voyage } from './voyage';
import { VoyageRuler } from './VoyageRuler';

type Step = Extract<JourneyItem, { kind: 'official' }>;

const NODE = 20;
const CARD_TOP = 20;
/** Le verre de nuit des cartes qu'on regarde de loin : la fiche en sort avec la même couleur. */
const GLASS = '#101C48';
/** La coche se pose, quitte la carte et touche son trait sur la réglette à CHECK_LANDS (ms). */
const CHECK_FILL = 220;
const CHECK_LEAVE = 240;
const CHECK_TRAVEL = 460;
const CHECK_LANDS = CHECK_LEAVE + CHECK_TRAVEL;

const openSteps = () => router.push({ pathname: '/(app)/parcours', params: { view: 'steps' } });
const titleOf = (i?: JourneyItem) => (!i ? '' : i.kind === 'official' ? i.step.title : i.custom.title);

type Props = {
  v: Voyage;
  pos: SharedValue<number>;
  from: string;
  to: string;
  /** La page sur laquelle on s'est posé. */
  onRest: (idx: number) => void;
};

/**
 * Le voyage, sous le doigt. La réglette porte toutes les étapes ; la carte, celle qu'on regarde. Glisser l'une ou
 * l'autre déplace la même valeur (`pos`), que lit aussi la Terre : l'avion, le soleil et la carte ne font qu'un.
 * La carte électrique est toujours ta prochaine démarche ; les autres sont en verre de nuit. Toucher une carte ouvre
 * sa fiche (le geste signature). Une démarche validée : sa coche s'envole jusqu'à son trait, puis l'avion avance.
 */
export function VoyageDeck({ v, pos, from, to, onRest }: Props) {
  const t = useT();
  const styles = useStyles();
  const reduce = useReducedMotion();
  const dir = useIsRTL() ? -1 : 1;
  const { width } = useWindowDimensions();
  const { pas, carte, geste } = useLocalSearchParams<{ pas?: string; carte?: string; geste?: string }>();
  const advance = useMorph((s) => s.advance);
  const clearAdvance = useMorph((s) => s.clearAdvance);
  const last = Math.max(0, v.here >= v.items.length ? v.items.length : v.items.length - 1);
  const [idx, setIdx] = useState(v.here);
  const [beat, setBeat] = useState(0);
  const [height, setHeight] = useState(236);
  const [top, setTop] = useState(0);
  const start = useSharedValue(0);
  const shown = useSharedValue(v.here);
  const span = width - 52;

  const show = (i: number) => {
    setIdx(i);
    haptics.select();
  };
  // Les mots changent quand une carte devient la plus proche du centre, pas à la fin du geste.
  useAnimatedReaction(
    () => Math.round(pos.get()),
    (now) => {
      // Comparé à la page montrée, pas à la valeur d'avant : une page changée pendant un rendu n'est jamais perdue.
      if (now === shown.get()) return;
      shown.set(now);
      scheduleOnRN(show, now);
    },
  );
  useEffect(() => {
    const timer = setTimeout(() => onRest(idx), 320);
    return () => clearTimeout(timer);
  }, [idx, onRest]);

  const settle = (page: number, velocity = 0) => {
    'worklet';
    const k = Math.max(0, Math.min(last, page));
    pos.set(reduce ? withTiming(k, { duration: 1 }) : withSpring(k, { ...motion.springFirm, velocity }));
  };
  // Le chemin avance (étape validée, reprise depuis le serveur) : la page suit, d'un vol posé.
  const { here } = v;
  useEffect(() => {
    pos.set(reduce ? here : withTiming(here, { duration: ms(900), easing: EASE_IN_OUT }));
  }, [here, reduce, pos]);
  // Développement : `/?pas=14` pose une page pour les captures, `carte=1` celle d'après la démarche du moment.
  useEffect(() => {
    if (!__DEV__ || (pas === undefined && !geste)) return;
    const timer = setTimeout(() => pos.set(pas === undefined ? here + (Number(carte) || 0) : Number(pas)), 300);
    return () => clearTimeout(timer);
  }, [pas, carte, geste, here, pos]);

  const pan = Gesture.Pan()
    .activeOffsetX([-12, 12])
    .failOffsetY([-14, 14])
    .onStart(() => start.set(pos.get()))
    .onUpdate((e) => {
      const next = start.get() - (e.translationX * dir) / span;
      // Aux deux bouts du voyage, ça résiste.
      pos.set(next < 0 ? next * 0.3 : next > last ? last + (next - last) * 0.3 : next);
    })
    .onEnd((e) => {
      const speed = (-e.velocityX * dir) / span;
      const base = Math.round(start.get());
      settle(Math.max(base - 1, Math.min(base + 1, Math.round(pos.get() + speed * 0.18))), speed);
    });

  // La coche qui s'envole de la carte jusqu'à son trait.
  const [track, setTrack] = useState({ y: 0, w: 0 });
  const fly = useSharedValue(0);
  const flying = useSharedValue(0);
  useEffect(() => {
    if (!advance) return;
    haptics.select();
    if (reduce) {
      const t1 = setTimeout(clearAdvance, 260);
      return () => clearTimeout(t1);
    }
    fly.set(0);
    flying.set(withDelay(ms(CHECK_LEAVE), withTiming(1, { duration: 1 })));
    fly.set(withDelay(ms(CHECK_LEAVE), withTiming(1, { duration: ms(CHECK_TRAVEL), easing: EASE_IN_OUT })));
    const t1 = setTimeout(() => {
      flying.set(withTiming(0, { duration: 140 }));
      setBeat((b) => b + 1);
      clearAdvance();
    }, ms(CHECK_LANDS));
    return () => clearTimeout(t1);
  }, [advance, reduce, clearAdvance, fly, flying]);
  const n = Math.max(1, v.items.length - 1);
  const along = 6 + (Math.min(here, n) * (track.w - 12)) / n;
  const dx = (along - CARD_PAD - NODE / 2) * dir;
  const dy = track.y + 20 - (top + CARD_TOP + NODE / 2);
  const ghost = useAnimatedStyle(() => {
    const k = fly.get();
    // Un arc, pas une droite : elle monte d'abord, puis file vers son trait.
    return { opacity: flying.get(), transform: [{ translateX: dx * k * k }, { translateY: dy * (1 - (1 - k) * (1 - k)) }, { scale: 1 - 0.45 * k }] };
  });

  const away = idx !== here;
  const officials = v.items.filter((i) => i.kind === 'official');
  const done = officials.filter((i) => i.done).length;
  const measure = (h: number) => setHeight((old) => (h > old ? h : old));

  return (
    <View>
      <View style={styles.status}>
        {away && idx < v.items.length ? (
          <Animated.View key="away" entering={FadeIn.duration(180)} style={styles.statusRow}>
            <Text variant="smallStrong" color="#fff" numberOfLines={1} style={{ flexShrink: 1 }}>
              {t('voyage.explore', { n: idx + 1, total: v.items.length })}
            </Text>
            <PressableScale onPress={() => settle(here)} haptic="select" style={styles.back}>
              <Undo2 size={14} color={aurora.dawn} strokeWidth={2.4} />
              <Text variant="smallStrong" color={aurora.dawnSoft}>
                {t('voyage.back')}
              </Text>
            </PressableScale>
          </Animated.View>
        ) : (
          <Animated.View key="here" entering={FadeIn.duration(180)} style={styles.statusRow}>
            <View style={styles.count}>
              {done ? (
                <Text variant="h2" color="#fff">
                  {done}
                </Text>
              ) : null}
              <Text variant="smallStrong" color="rgba(255,255,255,0.84)" numberOfLines={1} style={{ flexShrink: 1 }}>
                {done ? t('thread.done', { count: done, total: officials.length }) : t('thread.start', { city: from })}
              </Text>
            </View>
            <PressableScale onPress={openSteps} style={styles.all} accessibilityLabel={t('thread.doneA11y', { done, total: officials.length })}>
              <Text variant="smallStrong" color={aurora.glacier}>
                {t('thread.seeAll')}
              </Text>
            </PressableScale>
          </Animated.View>
        )}
      </View>

      <View onLayout={(e) => setTrack({ y: e.nativeEvent.layout.y, w: e.nativeEvent.layout.width })}>
        <VoyageRuler v={v} pos={pos} idx={idx} beat={beat} from={from} to={to} title={titleOf(v.items[idx])} dir={dir} onSettle={settle} />
      </View>

      <GestureDetector gesture={pan}>
        <View style={{ height, marginTop: 12 }} onLayout={(e) => setTop(e.nativeEvent.layout.y)}>
          {/* Seules la page montrée, ses voisines et ta prochaine démarche existent ; les autres attendent. */}
          {v.items.map((item, i) =>
            Math.abs(i - idx) <= 1 || i === here ? (
              <Page key={item.kind === 'official' ? item.step.id : item.custom.id} i={i} pos={pos} span={span} dir={dir} front={i === idx} height={height} onHeight={measure} onBring={() => settle(i)}>
                {item.kind === 'custom' ? <MineCard item={item} height={height} /> : i === here ? <NowCard item={item} checked={!!advance} height={height} /> : <FarCard item={item} index={i} offset={i - here} height={height} />}
              </Page>
            ) : null,
          )}
          {here >= v.items.length && Math.abs(v.items.length - idx) <= 1 ? (
            <Page i={v.items.length} pos={pos} span={span} dir={dir} front={idx === v.items.length} height={height} onHeight={measure} onBring={() => settle(v.items.length)}>
              <AllDoneCard height={height} />
            </Page>
          ) : null}
        </View>
      </GestureDetector>

      <Animated.View pointerEvents="none" style={[styles.ghost, { top: top + CARD_TOP }, ghost]}>
        <Check size={12} color={aurora.electric} strokeWidth={3.5} />
      </Animated.View>
    </View>
  );
}

type PageProps = { i: number; pos: SharedValue<number>; span: number; dir: number; front: boolean; height: number; onHeight: (h: number) => void; onBring: () => void; children: ReactNode };

/** La place d'une carte dans le voyage : au centre, ou qui attend un peu en arrière sur le côté. */
function Page({ i, pos, span, dir, front, height, onHeight, onBring, children }: PageProps) {
  const t = useT();
  const place = useAnimatedStyle(() => {
    const rel = i - pos.get();
    const far = Math.min(1, Math.abs(rel));
    return {
      zIndex: far < 0.5 ? 2 : 1,
      opacity: interpolate(Math.abs(rel), [0, 1, 1.5], [1, 0.62, 0], Extrapolation.CLAMP),
      transform: [{ perspective: 900 }, { translateX: rel * span * dir }, { rotateY: `${Math.max(-1, Math.min(1, rel)) * -14 * dir}deg` }, { scale: 1 - 0.07 * far }],
    };
  });
  return (
    <Animated.View style={[{ position: 'absolute', left: 0, right: 0, top: 0, minHeight: height }, place]} onLayout={(e) => onHeight(Math.ceil(e.nativeEvent.layout.height))} accessibilityElementsHidden={!front} importantForAccessibility={front ? 'auto' : 'no-hide-descendants'}>
      {children}
      {/* Une carte de côté se touche pour venir au centre, elle ne s'ouvre pas à l'aveugle. */}
      {front ? null : <PressableScale onPress={onBring} haptic={false} scaleTo={1} style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 }} accessibilityLabel={t('common.see')} />}
    </Animated.View>
  );
}

/** Le titre d'une carte : son icône garde les couleurs du thème, comme dans la fiche où il va se poser. */
const Heading = ({ step }: { step: Step['step'] }) => (
  <SchemeContext value={null}>
    <StepMorphHeading step={step} color="#fff" />
  </SchemeContext>
);

/** Rejoue l'ouverture en développement avec la carte active ou l'une des deux suivantes. */
function useDevStepGesture(openSheet: () => Promise<void>, source: string) {
  const { geste, n, lent, carte } = useLocalSearchParams<{ geste?: string; n?: string; lent?: string; carte?: string }>();
  useEffect(() => {
    if (!__DEV__ || !geste || source !== (carte ?? 'active') || devGesture.n === (n ?? '')) return;
    devGesture.n = n ?? '';
    devGesture.slow = Number(lent) || 1;
    const wait = useMorph.getState().open ? 1200 : 0;
    if (wait) closeMorph();
    const timer = setTimeout(() => {
      devGesture.after = geste === 'fermer' || geste === 'valider' ? geste : null;
      void openSheet();
    }, 1200 + wait);
    return () => clearTimeout(timer);
    // Une seule fois par lien ; les références de la carte sont lues au moment de la mesure.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [geste, n, lent, carte, source]);
}

/** Sous la fiche qui grandit, la carte s'estompe (sauf le titre, qui a déjà disparu : il voyage). */
const useFade = (active: boolean) => useAnimatedStyle(() => ({ opacity: active ? interpolate(morphProgress.get(), [0, 0.18], [1, 0], Extrapolation.CLAMP) : 1 }));

/** Le repère de la démarche du moment : un anneau blanc ; validée, il se remplit et une coche s'y pose. */
function Marker({ checked }: { checked: boolean }) {
  const styles = useStyles();
  const k = useSharedValue(checked ? 1 : 0);
  useEffect(() => {
    k.set(withTiming(checked ? 1 : 0, { duration: ms(CHECK_FILL), easing: EASE_OUT }));
  }, [checked, k]);
  const fill = useAnimatedStyle(() => ({ opacity: k.get(), transform: [{ scale: 0.55 + 0.45 * k.get() }] }));
  return (
    <View style={styles.marker}>
      <View style={styles.markerDot} />
      <Animated.View style={[styles.markerFill, fill]}>
        <Check size={12} color={aurora.electric} strokeWidth={3.5} />
      </Animated.View>
    </View>
  );
}

/** Ta prochaine démarche : la seule carte électrique du voyage. */
function NowCard({ item, checked, height }: { item: Step; checked: boolean; height: number }) {
  const { c } = useTheme();
  const styles = useStyles();
  const t = useT();
  const brief = useBrief();
  const { step } = item;
  const { cardRef, titleRef, active, openSheet } = useStepMorphSource(step, radius.xl);
  // Pendant la fermeture, on conserve le texte de la carte qui a été ouverte.
  const say = () => ({ id: step.id, late: daysFromToday(item.date) < 0, sentence: brief.step?.id === step.id ? brief.sentence : step.oneLiner });
  const [face, setFace] = useState(say);
  if (face.id !== step.id) setFace(say());
  const { late, sentence } = face;
  useDevStepGesture(openSheet, 'active');
  const fade = useFade(active);
  return (
    <PressableScale onPress={() => void openSheet()} scaleTo={1} haptic="press" accessibilityLabel={t('thread.openA11y', { title: step.title })}>
      <View ref={cardRef} collapsable={false}>
        <SpatialCard material="electric" radius={radius.xl} contentStyle={[styles.card, { minHeight: height }]}>
          <Animated.View key={step.id} entering={rise()} exiting={leave} style={styles.fill}>
            <Animated.View style={[styles.kicker, fade]}>
              <Marker checked={checked} />
              <Text variant="smallStrong" color="#fff" numberOfLines={1} style={{ flexShrink: 1 }}>
                {t('thread.next')}
              </Text>
              <Text variant="caption" color="rgba(255,255,255,0.85)">
                · {t('common.minutes', { n: step.minutes })}
              </Text>
            </Animated.View>
            <View ref={titleRef} collapsable={false} style={{ opacity: active ? 0 : 1 }}>
              <Heading step={step} />
            </View>
            <Animated.View style={[styles.rest, fade]}>
              <Text variant="small" color="rgba(255,255,255,0.92)" numberOfLines={3}>
                {sentence}
              </Text>
              <View style={styles.foot}>
                <View style={[styles.when, late && { backgroundColor: c.warningSoft }]}>
                  <Text variant="caption" color={late ? c.warningInk : '#fff'} numberOfLines={1}>
                    {late ? t('step.lateOn', { date: formatDayMonth(item.date) }) : t('step.forYou', { date: formatDayMonth(item.date) })}
                  </Text>
                </View>
                <View style={styles.go}>
                  <ArrowRight size={20} color={aurora.electric} strokeWidth={2.4} />
                </View>
              </View>
            </Animated.View>
          </Animated.View>
        </SpatialCard>
      </View>
    </PressableScale>
  );
}

/** Une étape qu'on regarde de loin, faite ou à venir : du verre de nuit, jamais électrique. */
function FarCard({ item, index, offset, height }: { item: Step; index: number; offset: number; height: number }) {
  const styles = useStyles();
  const t = useT();
  const { step, done } = item;
  const stamped = useJourneyStore((s) => s.doneAt[step.id]);
  const { cardRef, titleRef, active, openSheet } = useStepMorphSource(step, radius.xl, index, GLASS);
  useDevStepGesture(openSheet, String(offset));
  const fade = useFade(active);
  const when = !done ? t('step.forYou', { date: formatDayMonth(item.date) }) : stamped ? t('voyage.doneOn', { date: formatDayMonth(stamped) }) : t('voyage.done');
  return (
    <PressableScale onPress={() => void openSheet()} scaleTo={1} accessibilityLabel={`${t('thread.openA11y', { title: step.title })}. ${when}`}>
      <View ref={cardRef} collapsable={false} style={[styles.card, styles.glass, { minHeight: height }]}>
        <Animated.View style={[styles.kicker, fade]}>
          {done ? (
            <View style={styles.doneNode}>
              <Check size={12} color={GLASS} strokeWidth={3.5} />
            </View>
          ) : (
            <View style={styles.futureNode} />
          )}
          <Text variant="smallStrong" color={done ? '#fff' : aurora.glacier} numberOfLines={1} style={{ flexShrink: 1 }}>
            {when}
          </Text>
        </Animated.View>
        <View ref={titleRef} collapsable={false} style={{ opacity: active ? 0 : 1 }}>
          <Heading step={step} />
        </View>
        <Animated.View style={[styles.rest, fade]}>
          <Text variant="small" color="rgba(255,255,255,0.84)" numberOfLines={3}>
            {step.oneLiner}
          </Text>
          <View style={styles.foot}>
            <Text variant="caption" color={aurora.glacier}>
              {done ? '' : t('common.minutes', { n: step.minutes })}
            </Text>
            <View style={[styles.go, styles.goFar]}>
              <ArrowRight size={20} color="#fff" strokeWidth={2.4} />
            </View>
          </View>
        </Animated.View>
      </View>
    </PressableScale>
  );
}

/** Une tâche que tu as ajoutée toi-même : elle s'ouvre dans ton parcours. */
function MineCard({ item, height }: { item: Extract<JourneyItem, { kind: 'custom' }>; height: number }) {
  const styles = useStyles();
  const t = useT();
  return (
    <PressableScale onPress={openSteps} scaleTo={1} style={[styles.card, styles.glass, { minHeight: height }]} accessibilityLabel={`${item.custom.title}. ${formatDayMonth(item.date)}`}>
      <View style={styles.kicker}>
        {item.done ? (
          <View style={styles.doneNode}>
            <Check size={12} color={GLASS} strokeWidth={3.5} />
          </View>
        ) : (
          <View style={styles.futureNode} />
        )}
        <Text variant="smallStrong" color={aurora.glacier} numberOfLines={1} style={{ flexShrink: 1 }}>
          {t('voyage.mine')} · {formatDayMonth(item.date)}
        </Text>
      </View>
      <Text variant="title" color="#fff" numberOfLines={3}>
        {item.custom.title}
      </Text>
    </PressableScale>
  );
}

/** Tout est coché : la carte le dit simplement et ouvre le parcours. */
function AllDoneCard({ height }: { height: number }) {
  const styles = useStyles();
  const t = useT();
  return (
    <PressableScale onPress={openSteps} scaleTo={1} accessibilityLabel={t('thread.allDone')}>
      <SpatialCard material="aurora" dawn={1} radius={radius.xl} contentStyle={[styles.card, { minHeight: height }]}>
        <View style={styles.kicker}>
          <View style={styles.doneNode}>
            <Check size={12} color={GLASS} strokeWidth={3.5} />
          </View>
          <Text variant="smallStrong" color="#fff">
            {t('thread.allDone')}
          </Text>
        </View>
        <Text variant="title" color="#fff">
          {t('thread.allDoneTitle')}
        </Text>
        <Text variant="small" color="rgba(255,255,255,0.92)">
          {t('thread.allDoneSub')}
        </Text>
      </SpatialCard>
    </PressableScale>
  );
}

const useStyles = makeStyles(() => ({
  status: { minHeight: 44, justifyContent: 'center' },
  statusRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  count: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 },
  all: { minHeight: 44, justifyContent: 'center', paddingStart: 12 },
  back: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingStart: 12 },
  card: { padding: CARD_PAD, paddingTop: CARD_TOP, gap: 10 },
  fill: { flexGrow: 1, gap: 10 },
  glass: { borderRadius: radius.xl, backgroundColor: GLASS, borderWidth: 1, borderColor: 'rgba(168,199,255,0.26)', boxShadow: 'inset 0px 1px 1px rgba(255,255,255,0.16), 0px 16px 34px rgba(0,0,0,0.4)' },
  kicker: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: NODE },
  marker: { width: NODE, height: NODE, borderRadius: NODE / 2, borderWidth: 2.5, borderColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  markerDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#fff' },
  markerFill: { position: 'absolute', top: -2.5, left: -2.5, width: NODE, height: NODE, borderRadius: NODE / 2, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  doneNode: { width: NODE, height: NODE, borderRadius: NODE / 2, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  futureNode: { width: 12, height: 12, borderRadius: 6, borderWidth: 2, borderColor: aurora.glacier },
  rest: { flexGrow: 1, justifyContent: 'space-between', gap: 14 },
  foot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  when: { flexShrink: 1, paddingHorizontal: 12, paddingVertical: 7, borderRadius: radius.pill, backgroundColor: 'rgba(255,255,255,0.18)' },
  go: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff', boxShadow: 'inset 0px -3px 5px rgba(36,91,255,0.16), 0px 8px 18px rgba(4,16,80,0.35)' },
  goFar: { backgroundColor: 'rgba(168,199,255,0.16)', boxShadow: 'none', borderWidth: 1, borderColor: 'rgba(168,199,255,0.3)' },
  ghost: { position: 'absolute', start: CARD_PAD, width: NODE, height: NODE, borderRadius: NODE / 2, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
}));
