import * as WebBrowser from 'expo-web-browser';
import { AlertCircle, ArrowRight, Check, Home, MessagesSquare, Route, Users } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { interpolate, useAnimatedRef, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, withTiming, type AnimatedRef, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { toast } from '@/components/feedback/Toast';
import { PressableScale } from '@/components/ui/PressableScale';
import { haptics } from '@/lib/haptics';
import { enter } from '@/theme/motion';

import { longDate, shortDate } from '../copy';
import { persona, shortLabel, type Need } from '../scenario';
import type { AskTopic } from '../shared/ask';
import { AskSheet } from '../shared/AskSheet';
import { LText } from '../shared/LText';
import { useLab, useLabContext } from '../store';
import { Droplet } from './Droplet';
import { Aurora, Glass } from './Glass';
import { askThemeB, B, sys } from './theme';
import { TimeLens } from './TimeLens';

const NAV_H = 62;

/**
 * Direction B — Liquid Intelligence. Pas de tableau de bord : une seule surface nette (« Maintenant »), le reste
 * en verre derrière. Dalili IA n'est pas un onglet mais une goutte qu'on pose sur ce qui inquiète ; la lentille du
 * temps montre le parcours entier en grossissant seulement ce qu'on regarde.
 */
export function LensHome() {
  const { s, t, lang, rtl } = useLabContext();
  const toggleNeed = useLab((x) => x.toggleNeed);
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [ask, setAsk] = useState<AskTopic | null>(null);
  const [focus, setFocus] = useState(() => (s.current ? s.all.indexOf(s.current) : 0));

  // Cibles de la goutte : la carte « Maintenant », ce qui bloque, chaque papier, la lentille.
  const focusRef = useAnimatedRef<Animated.View>();
  const blockerRef = useAnimatedRef<Animated.View>();
  const need0 = useAnimatedRef<Animated.View>();
  const need1 = useAnimatedRef<Animated.View>();
  const need2 = useAnimatedRef<Animated.View>();
  const need3 = useAnimatedRef<Animated.View>();
  const lensRef = useAnimatedRef<Animated.View>();
  const needRefs = [need0, need1, need2, need3];
  const targets = [focusRef, blockerRef, ...needRefs, lensRef];
  const hover = useSharedValue(-1);

  const onDrop = (i: number) => {
    const cur = s.current;
    if (i === 0 && cur) setAsk({ kind: 'step', step: cur });
    else if (i === 1) setAsk({ kind: 'blocker' });
    else if (i >= 2 && i <= 5 && s.needs[i - 2]) setAsk({ kind: 'need', need: s.needs[i - 2] });
    else if (i === 6) setAsk({ kind: 'step', step: s.all[focus] });
  };

  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => scrollY.set(e.contentOffset.y));
  const top = useAnimatedStyle(() => ({ opacity: interpolate(scrollY.get(), [0, 40], [0, 1], 'clamp') }));

  const cur = s.current;
  const ready = s.needs.filter((n) => n.status === 'ready').length;
  // La goutte se pose au bout de la barre : à droite, ou à gauche en arabe.
  const dock = { x: rtl ? 16 + 31 : width - 16 - 31, y: height - insets.bottom - 10 - NAV_H / 2 };

  return (
    <View style={styles.root}>
      <Aurora scrollY={scrollY} />
      <Animated.ScrollView
        onScroll={onScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingTop: insets.top + 16, paddingBottom: insets.bottom + NAV_H + 48, paddingHorizontal: 16, gap: 12 }}>
        {/* En-tête : qui, quand, où */}
        <Animated.View entering={enter(0)} style={styles.header}>
          <View style={{ flex: 1 }}>
            <LText font={sys} weight="600" size={13} color={B.sub}>
              {longDate(s.today, lang)}
            </LText>
            <LText font={sys} weight="800" size={30} lh={35} tracking={-0.9} color={B.ink}>
              {t('hello', { name: persona.firstName })}
            </LText>
          </View>
          <Glass radius={22} style={styles.ctx}>
            <LText font={sys} weight="700" size={13} color={B.ink}>
              {persona.fromCode} → {persona.toCode}
            </LText>
            <LText font={sys} weight="600" size={12} color={B.sub}>
              J-{s.daysToArrival}
            </LText>
          </Glass>
        </Animated.View>

        {/* Maintenant : la seule surface nette */}
        {cur ? (
          <Animated.View entering={enter(1)}>
            <Target refObj={focusRef} index={0} hover={hover} radius={32}>
              <View style={styles.focus}>
                <View style={styles.eyebrow}>
                  <View style={styles.nowDot} />
                  <LText font={sys} weight="700" size={12} tracking={0.6} color={B.action} upper>
                    {t('now')}
                  </LText>
                  <LText font={sys} weight="600" size={12} color={B.faint}>
                    · {t('stepOf', { i: s.all.indexOf(cur) + 1, n: s.total })}
                  </LText>
                </View>
                <LText font={sys} weight="800" size={29} lh={33} tracking={-0.8} color={B.ink} accessibilityRole="header">
                  {cur.step.title}
                </LText>
                <LText font={sys} size={16} lh={23} color={B.sub}>
                  {cur.step.why}
                </LText>
                <View style={styles.metrics}>
                  <Metric big={`${cur.inDays} j`} small={t('dueBefore', { date: shortDate(cur.date, lang) })} />
                  <Metric big={`${cur.step.minutes} min`} small={t('today').toLowerCase()} />
                  {s.needs.length ? <Metric big={`${ready}/${s.needs.length}`} small={t('papersReadyShort')} /> : null}
                </View>
                <LText font={sys} size={12} color={B.faint}>
                  {t('suggested')}
                </LText>
                <PressableScale haptic="press" onPress={() => cur.step.action.url && WebBrowser.openBrowserAsync(cur.step.action.url)} style={styles.cta} accessibilityHint={t('openOfficial')}>
                  <LText font={sys} weight="700" size={16} color={B.onAction} style={{ flex: 1 }}>
                    {cur.step.action.label}
                  </LText>
                  <ArrowRight size={19} color={B.onAction} />
                </PressableScale>
              </View>
            </Target>
          </Animated.View>
        ) : null}

        {/* Ce qui peut bloquer */}
        {s.blocker && s.blockerStep ? (
          <Animated.View entering={enter(2)}>
            <Target refObj={blockerRef} index={1} hover={hover} radius={24}>
              <View style={styles.blocker}>
                <AlertCircle size={20} color={B.blocked} />
                <View style={{ flex: 1, gap: 2 }}>
                  <LText font={sys} weight="700" size={15} color={B.ink}>
                    {t('blockerTitle')}
                  </LText>
                  <LText font={sys} size={14.5} lh={20} color={B.sub}>
                    {t('blockerBody', { need: s.blocker.label, step: shortLabel(s.blockerStep.step) })}
                  </LText>
                </View>
              </View>
            </Target>
          </Animated.View>
        ) : null}

        {/* Les papiers : chacun est une cible */}
        <Animated.View entering={enter(3)} style={styles.needs}>
          {s.needs.map((n, i) => (
            <View key={n.label} style={styles.needCell}>
              <Target refObj={needRefs[i]} index={2 + i} hover={hover} radius={20}>
                <NeedChip n={n} onToggle={() => toggleNeed(n.label)} />
              </Target>
            </View>
          ))}
        </Animated.View>

        {/* La lentille du temps */}
        <Animated.View entering={enter(4)}>
          <Target refObj={lensRef} index={6} hover={hover} radius={28}>
            <View style={{ padding: 18 }}>
              <View style={styles.lensHead}>
                <LText font={sys} weight="700" size={17} color={B.ink}>
                  {t('navJourney')}
                </LText>
                <LText font={sys} weight="600" size={13} color={B.sub}>
                  {t('progress', { done: s.doneCount, total: s.total })}
                </LText>
              </View>
              <TimeLens s={s} focus={focus} onFocus={setFocus} />
            </View>
          </Target>
        </Animated.View>

        {/* Qui peut aider */}
        <Animated.View entering={enter(5)}>
          <Glass radius={24} style={styles.helper}>
            <View style={[styles.avatar, { backgroundColor: s.mentor.color }]}>
              <LText font={sys} weight="800" size={20} color="#FFFFFF">
                {s.mentor.firstName[0]}
              </LText>
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <LText font={sys} weight="700" size={15} color={B.ink}>
                {t('helper')}
              </LText>
              <LText font={sys} size={14} lh={19} color={B.sub}>
                {t('helperLine', { name: s.mentor.firstName, from: s.mentor.from, city: s.mentor.city, topics: s.mentor.specialties.slice(0, 2).join(', ') })}
              </LText>
            </View>
            <PressableScale onPress={() => toast(t('labOnly'), 'info')} style={styles.write} accessibilityLabel={t('write', { name: s.mentor.firstName })}>
              <MessagesSquare size={18} color={B.action} />
            </PressableScale>
          </Glass>
        </Animated.View>
      </Animated.ScrollView>

      {/* Bord haut : verre qui apparaît sous la barre d'état dès qu'on défile */}
      <Animated.View pointerEvents="none" style={[styles.topGlass, { height: insets.top + 6 }, top]}>
        <Glass radius={0} style={StyleSheet.absoluteFill} intensity={30} />
      </Animated.View>

      <GlassNav />
      <Droplet targets={targets} hover={hover} dock={dock} onDrop={onDrop} onTap={() => cur && setAsk({ kind: 'step', step: cur })} />
      {ask ? <AskSheet topic={ask} onClose={() => setAsk(null)} theme={askThemeB} /> : null}
    </View>
  );
}

/** Une surface de verre qui peut recevoir la goutte : elle s'allume et se soulève d'un rien quand on la survole. */
function Target({ refObj, index, hover, radius, children }: { refObj: AnimatedRef<Animated.View>; index: number; hover: SharedValue<number>; radius: number; children: React.ReactNode }) {
  const lit = useAnimatedStyle(() => ({ opacity: withTiming(hover.get() === index ? 1 : 0, { duration: 160 }) }));
  const lift = useAnimatedStyle(() => ({ transform: [{ scale: withTiming(hover.get() === index ? 1.015 : 1, { duration: 200 }) }] }));
  return (
    <Animated.View ref={refObj} style={lift} collapsable={false}>
      <Glass radius={radius}>{children}</Glass>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.lit, { borderRadius: radius }, lit]} />
    </Animated.View>
  );
}

function Metric({ big, small }: { big: string; small: string }) {
  return (
    <View style={styles.metric}>
      <LText font={sys} weight="800" size={19} tracking={-0.4} color={B.ink} numberOfLines={1}>
        {big}
      </LText>
      <LText font={sys} weight="500" size={11.5} color={B.sub} numberOfLines={2}>
        {small}
      </LText>
    </View>
  );
}

function NeedChip({ n, onToggle }: { n: Need; onToggle: () => void }) {
  const { t } = useLabContext();
  const st = {
    ready: { label: t('ready'), color: B.done, bg: B.doneSoft },
    check: { label: t('check'), color: B.check, bg: B.checkSoft },
    blocked: { label: t('blocked'), color: B.blocked, bg: B.blockedSoft },
  }[n.status];
  const toggleable = !n.from;
  // Un papier qui vient d'une étape du parcours n'est pas cochable à la main : simple surface, pas un bouton grisé.
  const Body = toggleable ? PressableScale : View;
  return (
    <Body
      haptic="select"
      onPress={onToggle}
      style={styles.need}
      accessible
      accessibilityRole={toggleable ? 'checkbox' : 'text'}
      accessibilityState={toggleable ? { checked: n.status === 'ready' } : undefined}
      accessibilityLabel={`${n.label}, ${st.label}`}>
      <View style={[styles.needBadge, { backgroundColor: st.bg }]}>
        {n.status === 'ready' ? <Check size={12} color={st.color} /> : <View style={[styles.needDot, { backgroundColor: st.color }]} />}
        <LText font={sys} weight="700" size={11} color={st.color}>
          {st.label}
        </LText>
      </View>
      <LText font={sys} weight="600" size={14} lh={18} color={B.ink} numberOfLines={2}>
        {n.label}
      </LText>
    </Body>
  );
}

/** Barre de verre flottante ; la goutte Dalili est posée à son bout, hors de la barre (comme une action à part). */
function GlassNav() {
  const { t } = useLabContext();
  const insets = useSafeAreaInsets();
  const items = [
    { icon: Home, label: t('navHome'), active: true },
    { icon: Route, label: t('navJourney') },
    { icon: Users, label: t('navMentors') },
    { icon: MessagesSquare, label: t('navCommunity') },
  ];
  return (
    <View style={[styles.navWrap, { bottom: insets.bottom + 10 }]} pointerEvents="box-none">
      <Glass radius={NAV_H / 2} style={styles.nav} intensity={60}>
        {items.map((it) => (
          <PressableScale
            key={it.label}
            haptic="select"
            onPress={() => (it.active ? haptics.tap() : toast(t('labOnly'), 'info'))}
            style={[styles.navItem, it.active && styles.navOn]}
            accessibilityRole="tab"
            accessibilityLabel={it.label}
            accessibilityState={{ selected: !!it.active }}>
            <it.icon size={21} color={it.active ? B.action : B.sub} />
            {it.active ? (
              <LText font={sys} weight="700" size={13} color={B.action}>
                {it.label}
              </LText>
            ) : null}
          </PressableScale>
        ))}
      </Glass>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: B.bg },
  header: { flexDirection: 'row', alignItems: 'flex-end', gap: 12, paddingHorizontal: 4, marginBottom: 4 },
  ctx: { paddingHorizontal: 14, paddingVertical: 8, alignItems: 'center' },
  focus: { padding: 20, gap: 12 },
  eyebrow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  nowDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: B.action },
  metrics: { flexDirection: 'row', gap: 8, marginTop: 2 },
  metric: { flex: 1, padding: 11, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.55)', borderWidth: 1, borderColor: B.glassLine, gap: 2, minHeight: 70 },
  cta: { minHeight: 54, borderRadius: 20, backgroundColor: B.action, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', gap: 10 },
  blocker: { flexDirection: 'row', gap: 12, padding: 16, alignItems: 'flex-start' },
  needs: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -5 },
  needCell: { width: '50%', padding: 5 },
  need: { padding: 13, gap: 8, minHeight: 92 },
  needBadge: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 10 },
  needDot: { width: 6, height: 6, borderRadius: 3 },
  lensHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  helper: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  avatar: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  write: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(1,77,248,0.08)' },
  lit: { borderWidth: 2, borderColor: B.aiInk, shadowColor: B.aiInk, shadowOpacity: 0.35, shadowRadius: 16, shadowOffset: { width: 0, height: 0 } },
  topGlass: { position: 'absolute', top: 0, left: 0, right: 0 },
  navWrap: { position: 'absolute', start: 16, end: 16 + 62 + 10 },
  nav: { height: NAV_H, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6, justifyContent: 'space-between' },
  navItem: { height: NAV_H - 12, minWidth: 48, paddingHorizontal: 12, borderRadius: (NAV_H - 12) / 2, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  navOn: { backgroundColor: 'rgba(1,77,248,0.10)' },
});
