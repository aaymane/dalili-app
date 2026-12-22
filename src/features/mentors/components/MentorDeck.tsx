import { router } from 'expo-router';
import { CalendarPlus, Check, MapPin, RotateCcw, Undo2, X } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { Extrapolation, interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { Knob } from '@/components/ui/Knob';
import { PressableScale } from '@/components/ui/PressableScale';
import { RingPortrait } from '@/components/ui/RingPortrait';
import { Text } from '@/components/ui/Text';
import type { Mentor } from '@/data/types';
import { useIsRTL, useT } from '@/i18n';
import { haptics } from '@/lib/haptics';
import { EASE_OUT, rise } from '@/theme/motion';
import { makeStyles, useTheme } from '@/theme/scheme';
import { motion, radius, tactile } from '@/theme/tokens';

import { SHOWN_FROM, type Match } from '../match';
import { useShortlist } from '../shortlist';
import { specialtyLabel } from '../specialties';
import { avatarTone } from '../tone';
import { useReasonLabel } from './useReasonLabel';

export type Ranked = { m: Mentor; match: Match };
/** 1 : gardé ; -1 : passé. À l'écran, « garder » est du côté de la fin de lecture (à gauche en arabe). */
type Side = -1 | 1;

const RING = 148;
const BODY_TOP = 62;
const ARC = 38;
const CARD_H = 400;
/** Au-delà, la carte part ; en dessous, elle revient sous le doigt. */
const THROW = 104;

/** Une carte : le visage posé sur l'arc de sa fiche, ce que vous avez en commun, et sa phrase. */
function Face({ item, w }: { item: Ranked; w: number }) {
  const { c } = useTheme();
  const t = useT();
  const styles = useStyles();
  const reason = useReasonLabel();
  const { m, match } = item;
  const name = `${m.firstName} ${m.lastName}`.trim();
  const strong = match.percent !== null && match.percent >= SHOWN_FROM;
  const label = strong ? t('choose.match', { n: match.percent }) : t('choose.other');
  // Les points communs d'abord ; s'il n'y en a pas assez, ses autres sujets.
  const chips = match.reasons.map((r) => ({ text: reason(r), on: true }));
  for (const s of m.specialties) if (chips.length < 4 && !match.reasons.some((r) => r.kind === 'topic' && r.topic === s)) chips.push({ text: specialtyLabel(s), on: false });
  return (
    <PressableScale
      onPress={() => router.push({ pathname: '/(app)/mentor/[id]', params: { id: m.id } })}
      scaleTo={0.985}
      style={{ width: w, height: CARD_H }}
      accessibilityLabel={t('choose.cardA11y', { name, headline: m.headline, city: m.city, match: label })}>
      {/* Le corps d'abord, puis l'arc : son ombre ne dessine pas de couture. */}
      <View style={styles.body} />
      <Svg width={w} height={ARC + 1} style={{ position: 'absolute', top: BODY_TOP }}>
        <Path d={`M0 ${ARC + 1} V${ARC} Q0 ${ARC - 14} 16 ${ARC - 18} Q${w / 2} ${-ARC * 0.62} ${w - 16} ${ARC - 18} Q${w} ${ARC - 14} ${w} ${ARC} V${ARC + 1} Z`} fill={c.card} />
      </Svg>
      <View style={{ alignItems: 'center' }}>
        {/* L'anneau est posé sur un disque de la couleur de la carte : il a l'air encastré dedans. */}
        <View style={[styles.seat, { backgroundColor: c.card }]}>
          <RingPortrait name={name} uri={m.avatarUrl} cacheKey={m.avatarPath} size={RING} color={avatarTone(name)} progress={(match.percent ?? 0) / 100} on="day" />
        </View>
      </View>
      <View style={styles.words}>
        <Text variant="title" align="center" numberOfLines={1} adjustsFontSizeToFit>
          {name}
        </Text>
        <Text variant="smallStrong" color={strong ? c.mentorInk : c.electric} align="center">
          {label}
        </Text>
        <Text variant="small" color={c.subtle} align="center" numberOfLines={1}>
          {m.headline}
        </Text>
        <View style={styles.line}>
          {m.languages.slice(0, 3).map((l) => (
            <View key={l} style={styles.lang} accessibilityLabel={t(`mentors.lang.${l}`)}>
              <Text variant="caption" color={c.electric} style={{ fontSize: 10 }}>
                {l === 'ber' ? 'AMZ' : l.toUpperCase()}
              </Text>
            </View>
          ))}
          <MapPin size={13} color={tactile.turquoise.face[1]} style={{ marginStart: 4 }} />
          <Text variant="small" color={c.subtle}>
            {m.city}
          </Text>
        </View>
        {m.quote ? (
          <Text variant="small" color={c.navy} align="center" numberOfLines={2} style={styles.quote}>
            {m.quote}
          </Text>
        ) : null}
        <View style={styles.chips}>
          {chips.slice(0, 4).map((x) => (
            <View key={x.text} style={[styles.chip, x.on && styles.chipOn]}>
              <Text variant="caption" color={x.on ? c.mentorInk : c.subtle} numberOfLines={1}>
                {x.text}
              </Text>
            </View>
          ))}
        </View>
      </View>
    </PressableScale>
  );
}

/** La carte du dessus : elle suit le doigt, penche, et part du côté choisi. */
function TopCard({ item, w, lead, leaving, from, onGone }: { item: Ranked; w: number; lead: SharedValue<number>; leaving: Side | null; from: Side | 0; onGone: (side: Side) => void }) {
  const reduce = useReducedMotion();
  const dir = useIsRTL() ? -1 : 1;
  const x = useSharedValue(from * dir * w * 1.5);
  const past = useSharedValue(false);
  const away = w * 1.5;
  useEffect(() => {
    if (from) x.set(reduce ? withTiming(0, { duration: 1 }) : withSpring(0, motion.springSoft));
  }, [from, reduce, x]);
  useEffect(() => {
    if (!leaving) return;
    lead.set(withTiming(1, { duration: 240, easing: EASE_OUT }));
    x.set(withTiming(leaving * dir * away, { duration: reduce ? 1 : 300, easing: EASE_OUT }, (end) => { if (end) scheduleOnRN(onGone, leaving); }));
    // Une fois par départ demandé au bouton.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leaving]);
  const pan = Gesture.Pan()
    .enabled(!leaving)
    .activeOffsetX([-12, 12])
    .failOffsetY([-14, 14])
    .onUpdate((e) => {
      x.set(e.translationX);
      lead.set(Math.min(1, Math.abs(e.translationX) / (w * 0.7)));
      const over = Math.abs(e.translationX) > THROW;
      if (over !== past.get()) {
        past.set(over);
        if (over) scheduleOnRN(haptics.select);
      }
    })
    .onEnd((e) => {
      const go = Math.abs(e.translationX) > THROW || Math.abs(e.velocityX) > 850;
      if (go) {
        const side: Side = (Math.abs(e.translationX) > THROW ? e.translationX : e.velocityX) * dir > 0 ? 1 : -1;
        lead.set(withTiming(1, { duration: 200 }));
        x.set(withTiming(side * dir * away, { duration: 240, easing: EASE_OUT }, (end) => { if (end) scheduleOnRN(onGone, side); }));
      } else {
        lead.set(withSpring(0, motion.springSoft));
        x.set(withSpring(0, motion.springSoft));
      }
    });
  const card = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }, { translateY: reduce ? 0 : Math.abs(x.get()) * 0.05 }, { rotateZ: reduce ? '0deg' : `${interpolate(x.get(), [-w, w], [-11, 11])}deg` }] }));
  const yes = useAnimatedStyle(() => ({ opacity: interpolate(x.get() * dir, [24, THROW], [0, 1], Extrapolation.CLAMP), transform: [{ scale: interpolate(x.get() * dir, [24, THROW], [0.6, 1], Extrapolation.CLAMP) }] }));
  const no = useAnimatedStyle(() => ({ opacity: interpolate(-x.get() * dir, [24, THROW], [0, 1], Extrapolation.CLAMP), transform: [{ scale: interpolate(-x.get() * dir, [24, THROW], [0.6, 1], Extrapolation.CLAMP) }] }));
  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={card}>
        <Face item={item} w={w} />
        <Animated.View pointerEvents="none" style={[local.stamp, { [dir > 0 ? 'left' : 'right']: 18, backgroundColor: tactile.turquoise.face[1] }, yes]}>
          <Check size={30} color="#fff" strokeWidth={3} />
        </Animated.View>
        <Animated.View pointerEvents="none" style={[local.stamp, { [dir > 0 ? 'right' : 'left']: 18, backgroundColor: tactile.coral.face[1] }, no]}>
          <X size={30} color="#fff" strokeWidth={3} />
        </Animated.View>
      </Animated.View>
    </GestureDetector>
  );
}

/** La carte d'après : elle attend derrière, et avance à mesure que celle du dessus s'en va. */
function NextCard({ item, w, lead }: { item: Ranked; w: number; lead: SharedValue<number> }) {
  const style = useAnimatedStyle(() => ({ opacity: 0.35 + 0.65 * lead.get(), transform: [{ translateY: 30 * (1 - lead.get()) }, { scale: 0.92 + 0.08 * lead.get() }] }));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, style]} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Face item={item} w={w} />
    </Animated.View>
  );
}

/**
 * Choisir son mentor, un visage à la fois. À droite on garde (« Ma sélection »), à gauche on passe (l'inverse en arabe) ; toucher la carte
 * ouvre la fiche. Rien n'est définitif : « Revenir » ramène la carte, et la liste complète reste dessous.
 */
export function MentorDeck({ list }: { list: Ranked[] }) {
  const t = useT();
  const styles = useStyles();
  const { width } = useWindowDimensions();
  const w = Math.min(width - 48, 380);
  const lead = useSharedValue(0);
  const keep = useShortlist((s) => s.keep);
  const drop = useShortlist((s) => s.drop);
  const keptIds = useShortlist((s) => s.kept);
  // Les mentors gardés lors d'une visite précédente ne repassent pas ; ceux d'aujourd'hui avancent avec `at`.
  const [before, setBefore] = useState(() => useShortlist.getState().kept);
  const [past, setPast] = useState<{ id: string; side: Side }[]>([]);
  const [leaving, setLeaving] = useState<Side | null>(null);
  const [back, setBack] = useState<{ id: string; side: Side } | null>(null);
  const deck = list.filter((x) => !before.includes(x.m.id));
  const left = deck.filter((x) => !past.some((p) => p.id === x.m.id));
  const top = left[0];
  const topId = top?.m.id;
  // La suivante est arrivée devant : celle d'après prend sa place derrière, en douceur.
  useEffect(() => {
    lead.set(withTiming(0, { duration: 180, easing: EASE_OUT }));
  }, [topId, lead]);

  const gone = (side: Side) => {
    if (!top) return;
    if (side === 1) {
      keep(top.m.id);
      haptics.success();
    }
    setBack(null);
    setLeaving(null);
    setPast((p) => [...p, { id: top.m.id, side }]);
  };
  const undo = () => {
    const last = past[past.length - 1];
    if (!last || leaving) return;
    if (last.side === 1) drop(last.id);
    setBack(last);
    setPast((p) => p.slice(0, -1));
  };
  const restart = () => {
    setBefore([]);
    setPast([]);
    setBack(null);
  };

  if (!top) {
    const kept = list.some((x) => keptIds.includes(x.m.id));
    return (
      <Animated.View entering={rise()} style={styles.end}>
        <Text variant="h1" color="#fff" align="center">
          {t(kept ? 'choose.doneTitle' : 'choose.seenTitle')}
        </Text>
        <Text variant="body" color="rgba(226,240,255,0.85)" align="center">
          {t(kept ? 'choose.doneText' : 'choose.seenText')}
        </Text>
        <Knob icon={RotateCcw} onPress={restart} accessibilityLabel={t('choose.restart')} label={t('choose.restart')} labelColor="#fff" />
      </Animated.View>
    );
  }
  const name = top.m.firstName;
  return (
    <View style={{ alignItems: 'center', gap: 16 }}>
      <View style={{ width: w, height: CARD_H }}>
        {left[1] ? <NextCard key={`n-${left[1].m.id}`} item={left[1]} w={w} lead={lead} /> : null}
        <TopCard key={`${top.m.id}-${past.length}`} item={top} w={w} lead={lead} leaving={leaving} from={back?.id === top.m.id ? back.side : 0} onGone={gone} />
      </View>
      <View style={styles.dock}>
        <Knob icon={Undo2} size={48} onPress={undo} disabled={!past.length || !!leaving} accessibilityLabel={t('choose.undoA11y')} label={t('choose.undo')} labelColor="#fff" />
        <Knob icon={X} tone="coral" size={64} onPress={() => setLeaving(-1)} disabled={!!leaving} accessibilityLabel={t('choose.passA11y', { name })} label={t('choose.pass')} labelColor="#fff" />
        <Knob icon={Check} tone="turquoise" size={64} onPress={() => setLeaving(1)} disabled={!!leaving} accessibilityLabel={t('choose.keepA11y', { name })} label={t('choose.keep')} labelColor="#fff" />
        <Knob icon={CalendarPlus} size={48} onPress={() => router.push({ pathname: '/(app)/mentor/reserver', params: { id: top.m.id } })} accessibilityLabel={t('choose.bookA11y', { name })} label={t('choose.book')} labelColor="#fff" />
      </View>
    </View>
  );
}

const local = StyleSheet.create({
  stamp: { position: 'absolute', top: BODY_TOP + 34, width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center', boxShadow: 'inset 0px 2px 2px rgba(255,255,255,0.55), 0px 8px 18px rgba(3,10,40,0.35)' },
});

const useStyles = makeStyles(({ c }) => ({
  body: { position: 'absolute', left: 0, right: 0, top: BODY_TOP + ARC, bottom: 0, backgroundColor: c.card, borderBottomLeftRadius: radius.xxl, borderBottomRightRadius: radius.xxl, boxShadow: '0px 22px 34px rgba(2,8,40,0.38)' },
  seat: { borderRadius: 999, padding: 5 },
  words: { alignItems: 'center', gap: 3, paddingHorizontal: 20, marginTop: 4 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 6 },
  lang: { minWidth: 28, height: 20, paddingHorizontal: 6, borderRadius: 10, borderWidth: 1.2, borderColor: c.electric, alignItems: 'center', justifyContent: 'center' },
  quote: { marginTop: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6, marginTop: 12, maxHeight: 60, overflow: 'hidden' },
  chip: { paddingHorizontal: 11, height: 27, justifyContent: 'center', borderRadius: radius.pill, borderWidth: 1.2, borderColor: c.lineStrong },
  chipOn: { borderColor: 'transparent', backgroundColor: c.mentorSoft },
  dock: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: 336, minHeight: 112, paddingHorizontal: 14, paddingVertical: 12, borderRadius: 40, backgroundColor: 'rgba(4,14,40,0.34)', boxShadow: 'inset 0px 2px 8px rgba(2,8,28,0.55), inset 0px -1px 0px rgba(200,235,255,0.20)' },
  end: { alignItems: 'center', justifyContent: 'center', gap: 14, paddingHorizontal: 36, minHeight: 330 },
}));
