import { Canvas, Circle, RadialGradient, vec } from '@shopify/react-native-skia';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { AlertTriangle, Check, Home, MessagesSquare, Route, Sparkles, Users } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { interpolate, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { toast } from '@/components/feedback/Toast';
import { PressableScale } from '@/components/ui/PressableScale';
import { haptics } from '@/lib/haptics';
import { enter, leave, rise } from '@/theme/motion';

import { longDate, shortDate } from '../copy';
import { persona, shortLabel, type Need } from '../scenario';
import type { AskTopic } from '../shared/ask';
import { AskSheet } from '../shared/AskSheet';
import { labFonts } from '../shared/fonts';
import { Grain } from '../shared/Grain';
import { LText } from '../shared/LText';
import { useLab, useLabContext } from '../store';
import { BoardingPass } from './BoardingPass';
import { DepartureBoard } from './DepartureBoard';
import { RouteStrip } from './RouteStrip';
import { A, askThemeA } from './theme';

const NAV_H = 64;

/**
 * Direction A — Beyond Borders. L'accueil comme un terminal : le compte à rebours en titre de film, le trajet en
 * barre de vol, l'étape en cours en carte d'embarquement (talon à détacher), ce qui bloque en « événement » façon
 * annonce de porte, les papiers en bagage cabine, la suite en tableau des départs.
 */
export function TerminalHome() {
  const { s, t, lang, rtl } = useLabContext();
  const markDone = useLab((x) => x.markDone);
  const undoDone = useLab((x) => x.undoDone);
  const toggleNeed = useLab((x) => x.toggleNeed);
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [ask, setAsk] = useState<AskTopic | null>(null);
  const [boardedId, setBoardedId] = useState<string | null>(null);
  const [undo, setUndo] = useState<{ id: string; label: string; next: string } | null>(null);

  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => scrollY.set(e.contentOffset.y));
  // Le titre recule et s'efface au défilement (≤ 12 px) ; la barre compacte prend le relais.
  const heroStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.get(), [0, 220], [1, 0.2], 'clamp'),
    transform: [{ translateY: interpolate(scrollY.get(), [-120, 0, 220], [-10, 0, 12], 'clamp') }, { scale: interpolate(scrollY.get(), [-160, 0], [1.06, 1], 'clamp') }],
  }));
  const bar = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.get(), [230, 290], [0, 1], 'clamp'),
    transform: [{ translateY: interpolate(scrollY.get(), [230, 290], [-10, 0], 'clamp') }],
  }));

  const cur = s.current;
  const rows = cur ? [cur, ...s.upcoming.slice(0, 4)] : s.upcoming;
  const index = cur ? s.all.indexOf(cur) + 1 : s.total;
  const hero = Math.min(width * 0.27, 110);

  const boarded = (id: string, label: string) => {
    const nextItem = s.upcoming[0];
    markDone(id);
    setBoardedId(null);
    setUndo({ id, label, next: nextItem ? shortLabel(nextItem.step) : '—' });
    setTimeout(() => setUndo((u) => (u?.id === id ? null : u)), 5000);
  };

  return (
    <View style={styles.root}>
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <Canvas style={{ width, height: 520 }}>
          <Circle c={vec(width * 0.5, 40)} r={width * 0.95}>
            <RadialGradient c={vec(width * 0.5, 40)} r={width * 0.95} colors={['rgba(47,107,255,0.30)', 'rgba(47,107,255,0.06)', 'rgba(5,7,15,0)']} />
          </Circle>
        </Canvas>
        <Grain amount={0.07} />
      </View>

      <Animated.ScrollView
        onScroll={onScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingTop: insets.top + 14, paddingBottom: insets.bottom + NAV_H + 92 }}>
        {/* En-tête */}
        <Animated.View entering={enter(0)} style={styles.header}>
          <LText font={labFonts.monoBold} size={12} tracking={3} color={A.white}>
            DALILI
          </LText>
          <LText font={labFonts.mono} size={11} tracking={1} color={A.sub} upper>
            {longDate(s.today, lang)}
          </LText>
        </Animated.View>

        {/* Titre : le compte à rebours */}
        <Animated.View style={[styles.hero, heroStyle]}>
          <Animated.View entering={enter(1)}>
            <LText size={17} lh={24} color={A.sub}>
              {t('hello', { name: persona.firstName })},
            </LText>
          </Animated.View>
          <Animated.View entering={enter(2)} style={styles.countRow} accessible accessibilityLabel={`${s.daysToArrival} ${t('daysBefore')}`}>
            <LText font={labFonts.signageHeavy} size={hero} lh={hero * 0.92} tracking={-2} color={A.white} style={{ includeFontPadding: false }}>
              {s.daysToArrival}
            </LText>
            <View style={{ flex: 1, paddingBottom: hero * 0.1 }}>
              <LText font={labFonts.signage} size={24} lh={26} color={A.white} upper>
                {t('daysBefore')}
              </LText>
              <LText font={labFonts.mono} size={11} color={A.sub} style={{ marginTop: 6 }} upper tracking={1}>
                {persona.toCode} · {shortDate(s.arrival, lang)}
              </LText>
            </View>
          </Animated.View>
          <Animated.View entering={enter(3)} style={{ marginTop: 12 }}>
            <RouteStrip s={s} />
          </Animated.View>
        </Animated.View>

        {/* L'étape en cours */}
        {cur ? (
          <Animated.View key={cur.step.id} entering={rise(s.doneCount > 6 ? 60 : 240)} style={{ marginTop: 22 }}>
            <BoardingPass item={cur} index={index} total={s.total} onAsk={setAsk} onStamp={() => setBoardedId(cur.step.id)} onBoarded={() => boarded(cur.step.id, shortLabel(cur.step))} />
          </Animated.View>
        ) : (
          <View style={[styles.panel, { marginTop: 26, padding: 22 }]}>
            <LText font={labFonts.signage} size={30} color={A.white}>
              {t('allDone')}
            </LText>
          </View>
        )}

        {/* Ce qui peut bloquer */}
        {s.blocker && s.blockerStep ? (
          <Animated.View entering={rise(320)} style={[styles.panel, styles.event]}>
            <View style={styles.eventBar} />
            <View style={styles.eventHead}>
              <AlertTriangle size={16} color={A.amber} />
              <LText font={labFonts.monoBold} size={10.5} tracking={1.4} color={A.amber} upper>
                {t('blockerTitle')}
              </LText>
            </View>
            <LText size={15} lh={22} color={A.white}>
              {t('blockerBody', { need: s.blocker.label, step: shortLabel(s.blockerStep.step) })}
            </LText>
            <View style={styles.eventActions}>
              <PressableScale onPress={() => setAsk({ kind: 'blocker' })} style={styles.ghost}>
                <Sparkles size={14} color={A.amber} />
                <LText font={labFonts.bodySemi} size={13.5} color={A.white}>
                  {t('ask')}
                </LText>
              </PressableScale>
              <PressableScale onPress={() => setAsk({ kind: 'step', step: s.blockerStep! })} style={styles.ghost}>
                <LText font={labFonts.bodySemi} size={13.5} color={A.white}>
                  {t('seeStep', { step: shortLabel(s.blockerStep.step) })}
                </LText>
              </PressableScale>
            </View>
          </Animated.View>
        ) : null}

        {/* Bagage cabine : les papiers */}
        {s.needs.length ? (
          <View style={[styles.panel, { marginTop: 14 }]}>
            <View style={{ padding: 16, paddingBottom: 6 }}>
              <LText font={labFonts.signage} size={22} color={A.white} upper tracking={0.6}>
                {t('cabin')}
              </LText>
              <LText size={13} color={A.sub}>
                {t('cabinSub')}
              </LText>
            </View>
            {s.needs.map((n) => (
              <NeedRow key={n.label} n={n} onAsk={() => setAsk({ kind: 'need', need: n })} onToggle={() => toggleNeed(n.label)} />
            ))}
          </View>
        ) : null}

        {/* Prochains départs */}
        <View style={{ marginTop: 14 }}>
          <DepartureBoard rows={rows} currentId={cur?.step.id ?? null} neededId={s.blockerStep?.step.id ?? null} boardedId={boardedId} onAsk={setAsk} />
        </View>

        {/* Qui peut aider */}
        <View style={[styles.panel, styles.crew]}>
          <View style={[styles.avatar, { backgroundColor: s.mentor.color }]}>
            <LText font={labFonts.signageHeavy} size={24} color={A.white}>
              {s.mentor.firstName[0]}
            </LText>
          </View>
          <View style={{ flex: 1, gap: 3 }}>
            <LText font={labFonts.mono} size={10} tracking={1.4} color={A.sub} upper>
              {t('helper')}
            </LText>
            <LText size={14.5} lh={21} color={A.white}>
              {t('helperLine', { name: s.mentor.firstName, from: s.mentor.from, city: s.mentor.city, topics: s.mentor.specialties.slice(0, 2).join(', ') })}
            </LText>
            <PressableScale onPress={() => toast(t('labOnly'), 'info')} style={[styles.ghost, { alignSelf: 'flex-start', marginTop: 6 }]}>
              <LText font={labFonts.bodySemi} size={13.5} color={A.white}>
                {t('write', { name: s.mentor.firstName })}
              </LText>
            </PressableScale>
          </View>
        </View>
      </Animated.ScrollView>

      {/* Barre compacte au défilement */}
      <Animated.View pointerEvents="none" style={[styles.bar, { paddingTop: insets.top }, bar]}>
        <BlurView tint="dark" intensity={45} style={StyleSheet.absoluteFill} />
        <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(5,7,15,0.55)' }]} />
        <View style={styles.barRow}>
          <LText font={labFonts.signageHeavy} size={20} color={A.white} tracking={0.6}>
            {persona.fromCode} → {persona.toCode} · J-{s.daysToArrival}
          </LText>
          {cur ? (
            <LText font={labFonts.mono} size={11} color={A.amber} upper>
              {shortLabel(cur.step)} · {shortDate(cur.date, lang)}
            </LText>
          ) : null}
        </View>
      </Animated.View>

      {/* Comptoir Dalili + navigation */}
      <View style={[styles.dock, { paddingBottom: insets.bottom + 6 }]} pointerEvents="box-none">
        <LinearGradient colors={['rgba(5,7,15,0)', 'rgba(5,7,15,0.92)', A.night]} style={StyleSheet.absoluteFill} pointerEvents="none" />
        {undo ? (
          <Animated.View entering={rise()} exiting={leave} style={styles.undo}>
            <Check size={16} color={A.mint} />
            <LText size={13.5} lh={19} color={A.white} style={{ flex: 1 }}>
              {t('stepDone', { step: undo.label, next: undo.next })}
            </LText>
            <PressableScale
              onPress={() => {
                undoDone(undo.id);
                setUndo(null);
              }}
              hitSlop={10}>
              <LText font={labFonts.bodySemi} size={14} color={A.amber}>
                {t('undo')}
              </LText>
            </PressableScale>
          </Animated.View>
        ) : null}
        <Nav rtl={rtl} onDesk={() => cur && setAsk({ kind: 'step', step: cur })} />
      </View>

      {ask ? <AskSheet topic={ask} onClose={() => setAsk(null)} theme={askThemeA} /> : null}
    </View>
  );
}

function NeedRow({ n, onAsk, onToggle }: { n: Need; onAsk: () => void; onToggle: () => void }) {
  const { t } = useLabContext();
  const map = {
    ready: { label: t('ready'), color: A.mint, bg: A.mintSoft },
    check: { label: t('check'), color: A.amber, bg: A.amberSoft },
    blocked: { label: t('blocked'), color: A.red, bg: A.redSoft },
  }[n.status];
  const toggleable = !n.from;
  return (
    <View style={styles.need}>
      <PressableScale scaleTo={0.98} onPress={onAsk} style={{ flex: 1, minHeight: 44, justifyContent: 'center' }} accessibilityLabel={`${n.label}, ${map.label}. ${t('ask')}`}>
        <LText size={15} lh={21} color={A.white}>
          {n.label}
        </LText>
      </PressableScale>
      {toggleable ? (
        <PressableScale haptic="select" onPress={onToggle} style={[styles.pill, { backgroundColor: map.bg }]} accessibilityRole="checkbox" accessibilityState={{ checked: n.status === 'ready' }} hitSlop={8}>
          {n.status === 'ready' ? <Check size={12} color={map.color} /> : null}
          <LText font={labFonts.monoBold} size={10.5} tracking={0.6} color={map.color} upper>
            {map.label}
          </LText>
        </PressableScale>
      ) : (
        <View style={[styles.pill, { backgroundColor: map.bg }]}>
          {n.status === 'ready' ? <Check size={12} color={map.color} /> : null}
          <LText font={labFonts.monoBold} size={10.5} tracking={0.6} color={map.color} upper>
            {map.label}
          </LText>
        </View>
      )}
    </View>
  );
}

/**
 * Navigation du terminal : quatre portes en lettres de signalétique, et au centre le comptoir Dalili (l'IA), qui
 * s'ouvre toujours sur l'étape en cours. Seul l'accueil existe dans le labo.
 */
function Nav({ rtl, onDesk }: { rtl: boolean; onDesk: () => void }) {
  const { t } = useLabContext();
  const items = [
    { icon: Home, label: t('navHome'), active: true },
    { icon: Route, label: t('navJourney') },
    { icon: Users, label: t('navMentors') },
    { icon: MessagesSquare, label: t('navCommunity') },
  ];
  const tabs = items.map((it) => (
        <PressableScale
          key={it.label}
          haptic="select"
          onPress={() => (it.active ? haptics.tap() : toast(t('labOnly'), 'info'))}
          style={styles.navItem}
          accessibilityRole="tab"
          accessibilityState={{ selected: !!it.active }}>
          {it.active ? <View style={styles.navActive} /> : null}
          <it.icon size={20} color={it.active ? A.white : A.faint} style={rtl && it.icon === Route ? { transform: [{ scaleX: -1 }] } : undefined} />
          <LText font={labFonts.mono} size={9} tracking={0.6} color={it.active ? A.white : A.faint} upper numberOfLines={1} adjustsFontSizeToFit>
            {it.label}
          </LText>
        </PressableScale>
  ));
  return (
    <View style={styles.nav} accessibilityRole="tablist">
      {tabs.slice(0, 2)}
      <PressableScale haptic="press" onPress={onDesk} style={styles.navItem} accessibilityLabel={`${t('desk')}. ${t('deskSub')}`}>
        <LinearGradient colors={['#4D6BFF', '#7A5AF8']} style={styles.deskDot}>
          <Sparkles size={18} color="#FFFFFF" />
        </LinearGradient>
        <LText font={labFonts.mono} size={9} tracking={0.6} color={A.amber} upper numberOfLines={1} adjustsFontSizeToFit>
          {t('desk').split(' ')[0]}
        </LText>
      </PressableScale>
      {tabs.slice(2)}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: A.night },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, marginBottom: 12 },
  hero: { paddingHorizontal: 20 },
  countRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 12, marginTop: 2 },
  panel: { marginHorizontal: 20, borderRadius: 22, backgroundColor: A.panel, borderWidth: 1, borderColor: A.line, overflow: 'hidden' },
  event: { marginTop: 26, padding: 16, paddingStart: 20, gap: 10 },
  eventBar: { position: 'absolute', start: 0, top: 0, bottom: 0, width: 4, backgroundColor: A.amber },
  eventHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  eventActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 2 },
  ghost: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: 13, borderRadius: 20, borderWidth: 1, borderColor: A.lineHi },
  need: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, minHeight: 52, borderTopWidth: 1, borderTopColor: A.line },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 9, minHeight: 28, borderRadius: 14 },
  crew: { marginTop: 14, padding: 16, flexDirection: 'row', gap: 14, alignItems: 'flex-start' },
  avatar: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  bar: { position: 'absolute', top: 0, left: 0, right: 0, overflow: 'hidden', borderBottomWidth: 1, borderBottomColor: A.line },
  barRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, height: 46 },
  dock: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingTop: 22 },
  deskDot: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginTop: -14, borderWidth: 3, borderColor: A.night },
  undo: {
    marginHorizontal: 20,
    marginBottom: 10,
    minHeight: 58,
    borderRadius: 18,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: A.panelHi,
    borderWidth: 1,
    borderColor: 'rgba(125,227,185,0.35)',
  },
  nav: { flexDirection: 'row', height: NAV_H, marginHorizontal: 12, borderTopWidth: 1, borderTopColor: A.line },
  navItem: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 5 },
  navActive: { position: 'absolute', top: -1, width: 28, height: 2.5, borderRadius: 2, backgroundColor: A.amber },
});
