import { router, useLocalSearchParams } from 'expo-router';
import { CalendarDays, Check, ListChecks, Plane, Route } from 'lucide-react-native';
import { useEffect, useState, type ReactNode } from 'react';
import { View, type ViewStyle } from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { SpatialCard } from '@/components/material/SpatialCard';
import { ArrowRight, ChevronRight } from '@/components/ui/DirIcons';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { SplitFlap } from '@/features/home/mentor/SplitFlap';
import { CARD_PAD } from '@/features/journey/morph/geometry';
import { closeMorph, devGesture, morphProgress, ms, useMorph } from '@/features/journey/morph/state';
import { StepMorphHeading } from '@/features/journey/morph/StepMorphHeading';
import { useStepMorphSource } from '@/features/journey/morph/useStepMorphSource';
import { useJourney, type JourneyItem } from '@/features/journey/store';
import { useTicket } from '@/features/journey/ticket';
import { useT } from '@/i18n';
import { daysFromToday, formatDayMonth } from '@/lib/date';
import { haptics } from '@/lib/haptics';
import { EASE_IN_OUT, EASE_OUT, leave, pop, reflow, rise } from '@/theme/motion';
import { makeStyles, useTheme } from '@/theme/scheme';
import { aurora, radius } from '@/theme/tokens';

import { useBrief } from '../brief';

/** Le fil passe au centre de cette colonne, alignée sur le repère de la carte (marge de la carte + 9). */
const GUTTER = 18;
const NODE = 18;
/** Le repère dans la carte : sous le bord haut de la carte, sur la ligne du sur-titre. */
const CARD_TOP = 20;
const KICKER_H = 18;
/** La coche se pose, quitte la carte, remonte le fil, et touche les étapes faites à CHECK_LANDS (ms). */
const CHECK_FILL = 220;
const CHECK_LEAVE = 240;
const CHECK_TRAVEL = 420;
const CHECK_LANDS = CHECK_LEAVE + CHECK_TRAVEL;

/** Le fil se dessine une fois par lancement ; ensuite, il est là d'emblée. */
let drawnOnce = false;

type Step = Extract<JourneyItem, { kind: 'official' }>;

/**
 * Le fil conducteur de l'accueil étudiant : le chemin vers la France, un trait bleu continu. Il part des étapes
 * faites (« 9 faites sur 23 »), plein, descend jusqu'au repère de la carte « Ta prochaine démarche » — le seul
 * point focal de l'écran —, puis continue en pointillés vers les deux étapes suivantes et l'arrivée (la ville, ou
 * le billet quand il est débloqué). Toucher la carte ouvre sa fiche (le geste signature). Une démarche validée :
 * le repère devient une coche, la coche remonte le fil jusqu'aux étapes faites (le compteur tombe d'un volet), et
 * la démarche suivante monte dans la carte.
 */
export function JourneyThread({ onArrival, destination }: { onArrival: () => void; destination?: ReactNode }) {
  const { c } = useTheme();
  const styles = useStyles();
  const t = useT();
  const reduce = useReducedMotion();
  const j = useJourney();
  const ticket = useTicket();
  const open = useMorph((s) => s.open);
  const advance = useMorph((s) => s.advance);
  const clearAdvance = useMorph((s) => s.clearAdvance);
  const [draw] = useState(() => !drawnOnce && !reduce);
  useEffect(() => {
    drawnOnce = true;
  }, []);

  // La carte garde la démarche ouverte tant que sa fiche est là, puis pendant que le chemin avance : la fiche
  // doit retomber sur la même carte, et la suivante n'arrive qu'après.
  const shownId = (open?.upcomingIndex === undefined ? open?.id : null) ?? advance ?? j.current?.step.id ?? null;
  const shown = (shownId ? j.all.find((i) => i.kind === 'official' && i.step.id === shownId) : null) as Step | null;
  const upcoming = j.upcoming.filter((i) => !(i.kind === 'official' && i.step.id === shownId));
  if (open?.upcomingIndex !== undefined && !upcoming.some((item) => item.kind === 'official' && item.step.id === open.id)) {
    const source = j.all.find((item) => item.kind === 'official' && item.step.id === open.id);
    if (source) upcoming.splice(open.upcomingIndex, 0, source);
  }
  // Validée depuis sa fiche, la démarche n'est comptée qu'une fois sa coche arrivée en haut du fil.
  const absorbing = !!shown?.done && (open?.id === shown.step.id || advance === shown.step.id);
  const doneCount = j.doneCount - (absorbing ? 1 : 0);

  // Les positions du nœud « faites » et de la carte, pour que la coche remonte le fil.
  const [doneY, setDoneY] = useState(0);
  const [cardY, setCardY] = useState(0);
  const ghost = useSharedValue(0);
  const ghostOn = useSharedValue(0);
  const pulse = useSharedValue(1);

  useEffect(() => {
    if (!advance) return;
    haptics.select();
    if (reduce) {
      const t1 = setTimeout(clearAdvance, 260);
      return () => clearTimeout(t1);
    }
    ghost.set(0);
    ghostOn.set(withDelay(ms(CHECK_LEAVE), withTiming(1, { duration: 1 })));
    ghost.set(withDelay(ms(CHECK_LEAVE), withTiming(doneY - cardY - CARD_TOP, { duration: ms(CHECK_TRAVEL), easing: EASE_IN_OUT })));
    const t1 = setTimeout(() => {
      // Arrivée en haut : le nœud bat une fois, le compteur tombe d'un volet, la suivante monte dans la carte.
      ghostOn.set(withTiming(0, { duration: 140 }));
      pulse.set(withSequence(withTiming(1.25, { duration: 110, easing: EASE_OUT }), withTiming(1, { duration: 280, easing: EASE_OUT })));
      clearAdvance();
    }, ms(CHECK_LANDS));
    return () => clearTimeout(t1);
    // Une fois par validation.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [advance]);

  const ghostStyle = useAnimatedStyle(() => ({ opacity: ghostOn.get(), transform: [{ translateY: ghost.get() }] }));
  const pulseStyle = useAnimatedStyle(() => ({ transform: [{ scale: pulse.get() }] }));

  const openSteps = (view: 'steps' | 'path' | 'calendar' = 'steps') => router.push({ pathname: '/(app)/parcours', params: { view } });

  return (
    <View>
      {/* Les étapes faites : le départ du fil (plein). */}
      <PressableScale
        onLayout={(e) => setDoneY(e.nativeEvent.layout.y)}
        onPress={() => openSteps()}
        scaleTo={0.98}
        style={styles.doneRow}
        accessibilityLabel={t('thread.doneA11y', { done: doneCount, total: j.total })}>
        <View style={styles.gutter}>
          <Animated.View style={[styles.node, doneCount ? styles.nodeDone : styles.nodeStart, pulseStyle]}>
            {doneCount ? <Check size={11} color={c.onAccent} strokeWidth={3.5} /> : null}
          </Animated.View>
          <Line kind="solid" draw={draw} delay={260} style={{ flex: 1 }} />
        </View>
        <View style={styles.doneText}>
          {doneCount ? (
            <>
              <SplitFlap value={String(doneCount)} label={String(doneCount)} size="ticketSm" mode="counter" tick />
              <Text variant="smallStrong" color={c.subtle} numberOfLines={1} style={{ flexShrink: 1 }}>
                {t('thread.done', { count: doneCount, total: j.total })}
              </Text>
            </>
          ) : (
            <Text variant="smallStrong" color={c.subtle} numberOfLines={1} style={{ flexShrink: 1 }}>
              {t('thread.start', { city: ticket.data.from })}
            </Text>
          )}
          <Text variant="smallStrong" color={c.electric} style={{ marginStart: 'auto' }}>
            {t('thread.seeAll')}
          </Text>
        </View>
      </PressableScale>

      {/* La carte : le fil y entre par le haut et s'arrête sur son repère. */}
      <View onLayout={(e) => setCardY(e.nativeEvent.layout.y)}>
        {shown ? <NextStepCard item={shown} checked={!!advance} draw={draw} progress={j.progress} /> : <AllDoneCard onPress={() => openSteps()} />}
      </View>

      {/* La suite, en pointillés : les deux prochaines étapes, puis l'arrivée. */}
      {upcoming.slice(0, 2).map((item, i) => (
        <Animated.View key={item.kind === 'official' ? item.step.id : item.custom.id} entering={rise(draw ? 520 + i * 70 : 0)} exiting={leave} layout={reflow}>
          <View style={styles.row}>
            <View style={styles.gutter}>
              <Line kind="dashed" style={{ height: 24 }} />
              <View style={styles.nodeFuture} />
              <Line kind="dashed" style={{ flex: 1 }} />
            </View>
            {item.kind === 'official' ? (
              <UpcomingCard item={item} index={i} />
            ) : (
              <PressableScale onPress={() => openSteps()} style={styles.rowText}>
                <Text variant="bodyStrong">{item.custom.title}</Text>
                <Text variant="caption" color={c.subtle}>{formatDayMonth(item.date)}</Text>
              </PressableScale>
            )}
          </View>
        </Animated.View>
      ))}

      <Animated.View entering={rise(draw ? 680 : 0)} layout={reflow}>
        {destination ? (
          <View>
            <View style={[styles.gutter, { marginStart: CARD_PAD, height: 18 }]}>
              <Line kind="dashed" style={{ flex: 1 }} />
            </View>
            {destination}
          </View>
        ) : (
          <PressableScale onPress={onArrival} scaleTo={0.98} style={styles.row} accessibilityLabel={t('ticket.hint')}>
            <View style={styles.gutter}>
              <Line kind="dashed" style={{ height: 8 }} />
              <View style={styles.nodeArrival}>
                <Plane size={13} color={c.electric} />
              </View>
            </View>
            <View style={[styles.rowText, { paddingTop: 10 }]}>
              <Text variant="bodyStrong" numberOfLines={1}>
                {ticket.data.to}
              </Text>
              <Text variant="caption" color={ticket.data.dateKnown ? c.muted : c.electric}>
                {ticket.data.dateKnown ? t('thread.arrival', { date: ticket.data.date }) : t('thread.arrivalUnknown')}
              </Text>
            </View>
          </PressableScale>
        )}
      </Animated.View>

      {/* La coche qui remonte le fil, de la carte jusqu'aux étapes faites. */}
      <Animated.View pointerEvents="none" style={[styles.node, styles.nodeDone, styles.ghost, { top: cardY + CARD_TOP }, ghostStyle]}>
        <Check size={11} color={c.onAccent} strokeWidth={3.5} />
      </Animated.View>

      <Animated.View entering={rise(draw ? 760 : 0)} style={styles.links}>
        {(
          [
            ['steps', t('journey.tabSteps'), ListChecks],
            ['path', t('journey.tabPath'), Route],
            ['calendar', t('journey.tabCalendar'), CalendarDays],
          ] as const
        ).map(([view, label, Icon]) => (
          <PressableScale key={view} onPress={() => openSteps(view)} haptic="select" style={styles.link} accessibilityLabel={label}>
            <Icon size={15} color={c.electric} />
            <Text variant="smallStrong" numberOfLines={1} style={{ flexShrink: 1 }}>
              {label}
            </Text>
          </PressableScale>
        ))}
      </Animated.View>
    </View>
  );
}

/** Un bout du fil : plein (le chemin parcouru), ou en pointillés (ce qui vient). Le plein se dessine de haut en bas. */
function Line({ kind, draw, delay = 0, style }: { kind: 'solid' | 'dashed'; draw?: boolean; delay?: number; style?: ViewStyle }) {
  const styles = useStyles();
  const grow = useSharedValue(draw ? 0 : 1);
  useEffect(() => {
    if (draw) grow.set(withDelay(delay, withTiming(1, { duration: 380, easing: EASE_OUT })));
  }, [draw, delay, grow]);
  const anim = useAnimatedStyle(() => ({ transform: [{ scaleY: grow.get() }] }));
  if (kind === 'solid') return <Animated.View style={[styles.solid, { transformOrigin: 'top' }, anim, style]} />;
  // Un pointillé vertical : un cadre en tirets dont on ne garde que le bord gauche.
  return (
    <View style={[styles.dashClip, style]}>
      <View style={styles.dash} />
    </View>
  );
}

/** Le repère de la démarche en cours : un anneau bleu ; validée, il se remplit et une coche s'y pose. */
function Marker({ checked, night }: { checked: boolean; night?: boolean }) {
  const { c } = useTheme();
  const styles = useStyles();
  const k = useSharedValue(checked ? 1 : 0);
  useEffect(() => {
    k.set(withTiming(checked ? 1 : 0, { duration: ms(CHECK_FILL), easing: EASE_OUT }));
  }, [checked, k]);
  const fill = useAnimatedStyle(() => ({ opacity: k.get(), transform: [{ scale: 0.55 + 0.45 * k.get() }] }));
  return (
    <View style={[styles.marker, night && { borderColor: aurora.glacier, backgroundColor: aurora.abyss }]}>
      <View style={[styles.markerDot, night && { backgroundColor: aurora.glacier }]} />
      <Animated.View style={[styles.markerFill, fill]}>
        <Check size={11} color={c.onAccent} strokeWidth={3.5} />
      </Animated.View>
    </View>
  );
}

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

function UpcomingCard({ item, index }: { item: Step; index: number }) {
  const { c } = useTheme();
  const t = useT();
  const styles = useStyles();
  const { cardRef, titleRef, active, openSheet } = useStepMorphSource(item.step, radius.lg, index);
  useDevStepGesture(openSheet, String(index + 1));
  const fade = useAnimatedStyle(() => ({
    opacity: active ? interpolate(morphProgress.get(), [0, 0.18], [1, 0], Extrapolation.CLAMP) : 1,
  }));

  return (
    <PressableScale scaleTo={1} onPress={() => void openSheet()} style={styles.upcoming} accessibilityLabel={t('thread.openA11y', { title: item.step.title })}>
      <View ref={cardRef} collapsable={false} style={styles.upcomingCard}>
        <View ref={titleRef} collapsable={false} style={{ opacity: active ? 0 : 1 }}>
          <StepMorphHeading step={item.step} compact />
        </View>
        <Animated.View style={[styles.upcomingMeta, fade]}>
          <Text variant="caption" color={c.subtle}>{formatDayMonth(item.date)}</Text>
          <ChevronRight size={16} color={c.electric} />
        </Animated.View>
      </View>
    </PressableScale>
  );
}

function NextStepCard({ item, checked, draw, progress }: { item: Step; checked: boolean; draw: boolean; progress: number }) {
  const { c } = useTheme();
  const styles = useStyles();
  const t = useT();
  const brief = useBrief();
  const { step } = item;
  const { cardRef, titleRef, active, openSheet } = useStepMorphSource(step, radius.xl);
  // Pendant la fermeture, on conserve le texte de la carte qui a été ouverte.
  const [face, setFace] = useState(() => ({ id: step.id, late: daysFromToday(item.date) < 0, sentence: brief.step?.id === step.id ? brief.sentence : step.oneLiner }));
  if (face.id !== step.id) setFace({ id: step.id, late: daysFromToday(item.date) < 0, sentence: brief.step?.id === step.id ? brief.sentence : step.oneLiner });
  const { late, sentence } = face;

  useDevStepGesture(openSheet, 'active');

  // Sous la fiche qui grandit, la carte s'estompe (sauf le titre, qui a déjà disparu : il voyage).
  const fade = useAnimatedStyle(() => ({ opacity: active ? interpolate(morphProgress.get(), [0, 0.18], [1, 0], Extrapolation.CLAMP) : 1 }));

  return (
    <Animated.View entering={draw ? rise(140) : undefined}>
      <PressableScale
        onPress={() => void openSheet()}
        scaleTo={1}
        haptic="press"
        accessibilityLabel={t('thread.openA11y', { title: step.title })}>
        <View ref={cardRef} collapsable={false}>
        <SpatialCard dawn={progress} radius={radius.xl} contentStyle={styles.aurora}>
          <View style={[styles.cardThread, { backgroundColor: aurora.glacier }]} />
          <Animated.View key={step.id} entering={rise()} exiting={leave} style={{ gap: 10 }}>
            <Animated.View style={[styles.kicker, fade]}>
              <Animated.View entering={draw ? pop(640) : undefined}>
                <Marker checked={checked} night />
              </Animated.View>
              <Text variant="smallStrong" color={aurora.glacier} numberOfLines={1} style={{ flexShrink: 1 }}>
                {t('thread.next')}
              </Text>
              <Text variant="caption" color="rgba(255,255,255,0.75)">
                · {t('common.minutes', { n: step.minutes })}
              </Text>
            </Animated.View>
            <View ref={titleRef} collapsable={false} style={{ opacity: active ? 0 : 1 }}>
              <StepMorphHeading step={step} color="#fff" />
            </View>
            <Animated.View style={[{ gap: 16 }, fade]}>
              <Text variant="small" color="rgba(255,255,255,0.86)">
                {sentence}
              </Text>
              <View style={styles.cardFoot}>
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
    </Animated.View>
  );
}

/** Tout est coché : la carte le dit simplement et ouvre le parcours. */
function AllDoneCard({ onPress }: { onPress: () => void }) {
  const { c } = useTheme();
  const styles = useStyles();
  const t = useT();
  return (
    <PressableScale onPress={onPress} scaleTo={0.98} style={styles.card} accessibilityLabel={t('thread.allDone')}>
      <View style={styles.cardThread} />
      <View style={styles.kicker}>
        <View style={[styles.node, styles.nodeDone]}>
          <Check size={11} color={c.onAccent} strokeWidth={3.5} />
        </View>
        <Text variant="overline" color={c.success}>
          {t('thread.allDone')}
        </Text>
      </View>
      <Text variant="title" style={{ marginTop: 10 }}>
        {t('thread.allDoneTitle')}
      </Text>
      <Text variant="small" color={c.subtle} style={{ marginTop: 8 }}>
        {t('thread.allDoneSub')}
      </Text>
    </PressableScale>
  );
}

const useStyles = makeStyles(({ c, shadow }) => ({
  gutter: { width: GUTTER, alignItems: 'center' },
  node: { width: NODE, height: NODE, borderRadius: NODE / 2, alignItems: 'center', justifyContent: 'center' },
  nodeDone: { backgroundColor: c.electric },
  nodeStart: { borderWidth: 2.5, borderColor: c.electric, backgroundColor: c.card },
  nodeFuture: { width: 10, height: 10, borderRadius: 5, borderWidth: 2, borderColor: c.muted, backgroundColor: c.bg },
  nodeArrival: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: c.electricSoft },
  solid: { width: 2, borderRadius: 1, backgroundColor: c.electric },
  dashClip: { width: 2, overflow: 'hidden' },
  dash: { position: 'absolute', left: 0, top: -2, bottom: -2, width: 8, borderWidth: 2, borderStyle: 'dashed', borderColor: c.line },
  doneRow: { flexDirection: 'row', gap: 14, paddingStart: CARD_PAD },
  doneText: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: NODE, paddingBottom: 16, marginTop: -5 },
  card: { borderRadius: radius.xl, backgroundColor: c.card, padding: CARD_PAD, paddingTop: CARD_TOP, ...shadow.md },
  aurora: { padding: CARD_PAD, paddingTop: CARD_TOP, minHeight: 236 },
  cardThread: { position: 'absolute', top: 0, start: CARD_PAD + NODE / 2 - 1, width: 2, height: CARD_TOP, backgroundColor: c.electric },
  kicker: { flexDirection: 'row', alignItems: 'center', gap: 10, height: KICKER_H },
  marker: { width: NODE, height: NODE, borderRadius: NODE / 2, borderWidth: 2.5, borderColor: c.electric, backgroundColor: c.card, alignItems: 'center', justifyContent: 'center' },
  markerDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: c.electric },
  markerFill: { position: 'absolute', top: -2.5, left: -2.5, width: NODE, height: NODE, borderRadius: NODE / 2, backgroundColor: c.electric, alignItems: 'center', justifyContent: 'center' },
  cardFoot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  when: { flexShrink: 1, paddingHorizontal: 12, paddingVertical: 7, borderRadius: radius.pill, backgroundColor: 'rgba(143,208,255,0.20)' },
  go: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff' },
  row: { flexDirection: 'row', gap: 14, paddingStart: CARD_PAD },
  upcoming: { flex: 1, paddingTop: 8 },
  upcomingCard: { padding: 10, borderRadius: radius.lg, backgroundColor: c.card, borderWidth: 1, borderColor: c.line },
  upcomingMeta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginStart: 54 },
  rowText: { flex: 1, gap: 1, paddingTop: 8, paddingBottom: 10 },
  ghost: { position: 'absolute', start: CARD_PAD },
  links: { flexDirection: 'row', gap: 8, marginTop: 18 },
  link: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 44, paddingHorizontal: 8, borderRadius: radius.pill, backgroundColor: c.card, ...shadow.sm },
}));
