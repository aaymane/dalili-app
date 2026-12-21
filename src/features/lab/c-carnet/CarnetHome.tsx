import * as WebBrowser from 'expo-web-browser';
import { LinearGradient } from 'expo-linear-gradient';
import { PenLine, Route, Sun, Users } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedProps, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';

import { toast } from '@/components/feedback/Toast';
import { PressableScale } from '@/components/ui/PressableScale';
import { EASE_OUT, enter } from '@/theme/motion';

import { longDate, shortDate } from '../copy';
import { persona, shortLabel, type Need } from '../scenario';
import type { AskTopic } from '../shared/ask';
import { AskSheet } from '../shared/AskSheet';
import { labFonts } from '../shared/fonts';
import { Grain } from '../shared/Grain';
import { LText } from '../shared/LText';
import { useLab, useLabContext } from '../store';
import { DogEar, HandArrow, InkCheck, RedCircle, Rules, Tape, Underline } from './ink';
import { PageCurl, type CurlHandle } from './PageCurl';
import { askThemeC, C } from './theme';

const NAV_H = 58;
const PAPER: [number, number, number] = [0xfb / 255, 0xf7 / 255, 0xee / 255];
const APath = Animated.createAnimatedComponent(Path);

/**
 * Direction C — A New Chapter. L'accueil est un carnet de voyage de trois pages qui tiennent chacune dans l'écran :
 * « Aujourd'hui » (le chapitre en cours, ses papiers à cocher, ce qui manque entouré en rouge), « Ton chemin » (le
 * trajet dessiné à l'encre, chapitre par chapitre), « Ton entourage » (la mentore en photo scotchée, un mot à Dalili).
 * On tourne les pages au doigt, ou par les onglets.
 */
export function CarnetHome() {
  const { s, t, rtl } = useLabContext();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [page, setPage] = useState(0);
  const curl = useRef<CurlHandle>(null);
  const [ask, setAsk] = useState<AskTopic | null>(null);

  const bookW = width - 16 - 30;
  const bookH = height - insets.top - 10 - (NAV_H + insets.bottom + 10);
  const go = (to: number) => curl.current?.turnTo(to);

  const pages = [
    <TodayPage key="today" w={bookW} h={bookH} onAsk={setAsk} onTurn={() => go(1)} />,
    <PathPage key="path" w={bookW} h={bookH} visible={page === 1} onTurn={() => go(2)} />,
    <PeoplePage key="people" w={bookW} h={bookH} onAsk={() => s.current && setAsk({ kind: 'step', step: s.current })} />,
  ];
  const tabs = [
    { icon: Sun, label: t('pageToday'), color: '#F3D27A' },
    { icon: Route, label: t('pagePath'), color: '#B9D3F2' },
    { icon: Users, label: t('pagePeople'), color: '#F2BCBC' },
  ];

  return (
    <View style={styles.root}>
      <View style={[styles.bookWrap, { top: insets.top + 10, start: 16, width: bookW, height: bookH }]}>
        {/* Épaisseur du carnet : deux feuilles décalées dessous */}
        <View style={[styles.sheetBehind, { transform: [{ translateX: rtl ? -5 : 5 }, { translateY: 5 }] }]} />
        <View style={[styles.sheetBehind, { transform: [{ translateX: rtl ? -2.5 : 2.5 }, { translateY: 2.5 }] }]} />
        {/* Onglets du carnet */}
        {tabs.map((tab, i) => (
          <PressableScale
            key={tab.label}
            haptic="select"
            onPress={() => go(i)}
            style={[styles.tab, { top: 70 + i * 74, backgroundColor: tab.color, end: page === i ? -30 : -24 }]}
            accessibilityRole="tab"
            accessibilityLabel={tab.label}
            accessibilityState={{ selected: page === i }}>
            <tab.icon size={16} color={C.ink} />
          </PressableScale>
        ))}
        <View style={styles.book}>
          <PageCurl pages={pages} index={page} onIndex={setPage} handle={curl} width={bookW} height={bookH} paper={PAPER} version={`${s.doneCount}-${s.needs.map((n) => n.status).join('')}`} />
        </View>
        <Grain color={[0.12, 0.16, 0.31]} amount={0.05} scale={2.2} />
      </View>

      <CarnetNav onPen={() => s.current && setAsk({ kind: 'step', step: s.current })} />
      {ask ? <AskSheet topic={ask} onClose={() => setAsk(null)} theme={askThemeC} /> : null}
    </View>
  );
}

/** Le fond de page commun : papier, lignes, reliure, numéro, coin corné. */
function Paper({ w, h, n, children, onTurn }: { w: number; h: number; n: number; children: React.ReactNode; onTurn?: () => void }) {
  const { rtl, t } = useLabContext();
  return (
    <View style={[styles.paper, { width: w, height: h }]}>
      <Rules width={w} height={h} top={86} gap={30} />
      <LinearGradient
        colors={['rgba(31,40,80,0.10)', 'rgba(31,40,80,0)']}
        start={{ x: rtl ? 1 : 0, y: 0 }}
        end={{ x: rtl ? 0 : 1, y: 0 }}
        style={[styles.spine, rtl ? { right: 0 } : { left: 0 }]}
        pointerEvents="none"
      />
      {children}
      <LText font={labFonts.serifItalic} size={13} color={C.pencil} style={styles.folio}>
        {n}
      </LText>
      {onTurn ? (
        <PressableScale haptic={false} onPress={onTurn} style={[styles.ear, rtl ? { left: 0, transform: [{ scaleX: -1 }] } : { right: 0 }]} accessibilityLabel={t('turn')} hitSlop={6}>
          <DogEar size={38} />
        </PressableScale>
      ) : null}
    </View>
  );
}

// ─────────────────────────────── Page 1 : Aujourd'hui ───────────────────────────────

function TodayPage({ w, h, onAsk, onTurn }: { w: number; h: number; onAsk: (t: AskTopic) => void; onTurn: () => void }) {
  const { s, t, lang, rtl } = useLabContext();
  const toggleNeed = useLab((x) => x.toggleNeed);
  const cur = s.current;
  if (!cur)
    return (
      <Paper w={w} h={h} n={1}>
        <View style={{ padding: 24, paddingTop: 60 }}>
          <LText font={labFonts.serifBold} size={30} lh={36} color={C.ink}>
            {t('allDone')}
          </LText>
        </View>
      </Paper>
    );
  const chapter = s.all.indexOf(cur) + 1;
  return (
    <Paper w={w} h={h} n={1} onTurn={onTurn}>
      <View style={styles.pagePad}>
        <Animated.View entering={enter(0)} style={styles.dateRow}>
          <LText font={labFonts.hand} size={20} color={C.inkSoft}>
            {longDate(s.today, lang)} · {persona.fromCity}
          </LText>
        </Animated.View>
        <Animated.View entering={enter(1)}>
          <LText font={labFonts.serifItalic} size={17} color={C.pen} style={{ marginTop: 14 }}>
            {t('chapter', { n: chapter })} · {shortLabel(cur.step).toLowerCase()}
          </LText>
          <LText font={labFonts.serifBold} size={29} lh={34} tracking={-0.4} color={C.ink} style={{ marginTop: 4, maxWidth: w - 44 - 118 }} accessibilityRole="header">
            {cur.step.title}
          </LText>
        </Animated.View>

        {/* Post-it de l'échéance, scotché en haut à droite */}
        <Animated.View entering={enter(2)} style={[styles.postit, rtl ? { left: 14 } : { right: 14 }]}>
          <Tape color={C.tapeBlue} rotate={6} style={{ top: -12, left: 14, width: 52, height: 18 }} />
          <LText font={labFonts.hand} size={16} lh={17} color={C.inkSoft}>
            {t('boardBefore').toLowerCase()}
          </LText>
          <LText font={labFonts.serifBold} size={26} lh={28} color={C.ink}>
            {shortDate(cur.date, lang)}
          </LText>
          <LText font={labFonts.handBold} size={19} lh={20} color={C.red}>
            {t('dueIn', { n: cur.inDays })}
          </LText>
        </Animated.View>

        <Animated.View entering={enter(2)}>
          <LText size={15} lh={22} color={C.inkSoft} style={{ marginTop: 12 }}>
            {cur.step.why}
          </LText>
          <LText font={labFonts.hand} size={17} color={C.pencil} style={{ marginTop: 4 }}>
            {t('minutes', { n: cur.step.minutes })} · {t('suggested').replace(/\.$/, '')}
          </LText>
        </Animated.View>

        <Animated.View entering={enter(3)} style={{ marginTop: 16 }}>
          <LText font={labFonts.serif} size={18} color={C.ink}>
            {t('todo')}
          </LText>
          <View style={{ marginTop: 6 }}>
            {s.needs.map((n) => (
              <NeedLine key={n.label} n={n} onToggle={() => toggleNeed(n.label)} onAsk={() => onAsk({ kind: 'need', need: n })} />
            ))}
          </View>
        </Animated.View>

        <Animated.View entering={enter(4)} style={{ marginTop: 14 }}>
          <PressableScale haptic="press" onPress={() => cur.step.action.url && WebBrowser.openBrowserAsync(cur.step.action.url)} style={styles.cta} accessibilityHint={t('openOfficial')}>
            <PenLine size={18} color={C.onPen} />
            <LText font={labFonts.bodySemi} size={15.5} color={C.onPen} style={{ flex: 1 }}>
              {cur.step.action.label}
            </LText>
          </PressableScale>
        </Animated.View>

        <Animated.View entering={enter(5)} style={styles.noteRow}>
          <PressableScale onPress={() => onAsk({ kind: 'step', step: cur })} style={styles.note} accessibilityLabel={t('postit')}>
            <LText font={labFonts.handBold} size={19} lh={21} color={C.ink}>
              {t('postit')}
            </LText>
            <LText font={labFonts.hand} size={16} color={C.inkSoft}>
              — Dalili
            </LText>
          </PressableScale>
        </Animated.View>
      </View>
    </Paper>
  );
}

function NeedLine({ n, onToggle, onAsk }: { n: Need; onToggle: () => void; onAsk: () => void }) {
  const { t } = useLabContext();
  const [box, setBox] = useState({ w: 0, h: 0 });
  const derived = !!n.from;
  return (
    <View>
      <View style={styles.need}>
        <PressableScale
          haptic="select"
          onPress={derived ? onAsk : onToggle}
          style={styles.needBox}
          accessibilityRole={derived ? 'button' : 'checkbox'}
          accessibilityState={derived ? undefined : { checked: n.status === 'ready' }}
          accessibilityLabel={`${n.label}, ${t(n.status === 'ready' ? 'ready' : n.status === 'blocked' ? 'blocked' : 'check')}`}
          hitSlop={6}>
          <InkCheck checked={n.status === 'ready'} color={derived ? C.stamp : C.pen} />
        </PressableScale>
        <PressableScale haptic="tap" scaleTo={0.98} onPress={onAsk} style={{ flexShrink: 1 }} accessibilityLabel={`${t('ask')} : ${n.label}`}>
          <View onLayout={(e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })} style={{ paddingHorizontal: 8, paddingVertical: 5 }}>
            <LText size={15} lh={21} color={n.status === 'ready' ? C.inkSoft : C.ink} numberOfLines={1}>
              {n.label}
            </LText>
            {n.status === 'blocked' && box.w > 0 ? <RedCircle width={box.w} height={box.h} delay={700} /> : null}
          </View>
        </PressableScale>
      </View>
      {n.status === 'blocked' ? (
        <View style={styles.margin}>
          <HandArrow width={26} height={18} up />
          <LText font={labFonts.handBold} size={17} lh={18} color={C.red}>
            {t('margin')} · {t('pagePath').toLowerCase()}, p. 2
          </LText>
        </View>
      ) : null}
    </View>
  );
}

// ─────────────────────────────── Page 2 : Ton chemin ───────────────────────────────

function PathPage({ w, h, visible, onTurn }: { w: number; h: number; visible: boolean; onTurn: () => void }) {
  const { s, t, lang, rtl } = useLabContext();
  const reduce = useReducedMotion();
  const top = 120;
  const bottom = h - 70;
  const n = s.all.length;
  const curIdx = s.current ? s.all.indexOf(s.current) : n - 1;

  // Un chemin sinueux tracé de haut en bas ; les chapitres sont posés à intervalles réguliers le long du tracé.
  const geo = useMemo(() => {
    const pts: { x: number; y: number }[] = [];
    const M = 160;
    for (let k = 0; k <= M; k++) {
      const u = k / M;
      const xr = 0.5 + 0.3 * Math.sin(u * Math.PI * 2.7 + 0.4);
      pts.push({ x: (rtl ? 1 - xr : xr) * w, y: top + u * (bottom - top) });
    }
    const cum = [0];
    for (let k = 1; k < pts.length; k++) cum.push(cum[k - 1] + Math.hypot(pts[k].x - pts[k - 1].x, pts[k].y - pts[k - 1].y));
    const L = cum[cum.length - 1];
    const at = (len: number) => {
      let k = cum.findIndex((c) => c >= len);
      if (k <= 0) k = 1;
      const f = (len - cum[k - 1]) / (cum[k] - cum[k - 1] || 1);
      return { x: pts[k - 1].x + (pts[k].x - pts[k - 1].x) * f, y: pts[k - 1].y + (pts[k].y - pts[k - 1].y) * f };
    };
    const d = pts.map((p, k) => `${k ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
    const dots = s.all.map((_, i) => at((i / (n - 1)) * L));
    return { d, L, dots, doneLen: (curIdx / (n - 1)) * L };
  }, [w, rtl, top, bottom, n, curIdx, s.all]);

  // L'encre se trace quand la page est sous les yeux (une fois), puis avance quand une étape est faite.
  const drawn = useSharedValue(reduce ? geo.doneLen : 0);
  useEffect(() => {
    if (visible || reduce) drawn.set(withDelay(reduce ? 0 : 200, withTiming(geo.doneLen, { duration: reduce ? 0 : 1100, easing: EASE_OUT })));
  }, [visible, reduce, geo.doneLen, drawn]);
  const ink = useAnimatedProps(() => ({ strokeDashoffset: geo.L - drawn.get() }));

  const labelled = new Set([0, curIdx, s.blockerStep ? s.all.indexOf(s.blockerStep) : -1, s.all.findIndex((x) => x.step.id === 'arrivee')]);
  return (
    <Paper w={w} h={h} n={2} onTurn={onTurn}>
      <View style={styles.pagePad}>
        <LText font={labFonts.serifBold} size={28} lh={32} color={C.ink}>
          {t('pagePath')}
        </LText>
        <LText font={labFonts.hand} size={19} color={C.inkSoft}>
          {t('written', { done: s.doneCount, left: s.total - s.doneCount })}
        </LText>
      </View>
      <Svg width={w} height={h} style={StyleSheet.absoluteFill} pointerEvents="none">
        <Path d={geo.d} stroke={C.pencil} strokeWidth={1.6} strokeDasharray={[2, 7]} strokeLinecap="round" fill="none" />
        <APath d={geo.d} stroke={C.ink} strokeWidth={2.4} strokeLinecap="round" fill="none" strokeDasharray={[geo.L, geo.L]} animatedProps={ink} />
        {geo.dots.map((p, i) => {
          const it = s.all[i];
          const isCur = i === curIdx;
          return (
            <Circle
              key={it.step.id}
              cx={p.x}
              cy={p.y}
              r={isCur ? 8 : 4.5}
              fill={it.done ? C.stamp : isCur ? C.pen : C.paper}
              stroke={it === s.blockerStep ? C.red : it.done ? C.stamp : isCur ? C.pen : C.pencil}
              strokeWidth={isCur ? 3 : 1.6}
            />
          );
        })}
      </Svg>
      {geo.dots.map((p, i) => {
        if (!labelled.has(i)) return null;
        const it = s.all[i];
        const isCur = i === curIdx;
        // Le repère de ce qui bloque se met du côté opposé au « tu es ici », pour ne jamais le chevaucher.
        const isBlock = it === s.blockerStep;
        const curLeft = geo.dots[curIdx].x > w * 0.55;
        const leftSide = isBlock ? !curLeft : p.x > w * 0.55;
        const color = it === s.blockerStep ? C.red : isCur ? C.pen : it.done ? C.stamp : C.inkSoft;
        return (
          <View key={it.step.id} pointerEvents="none" style={[styles.pathLabel, { top: p.y - (isBlock ? 2 : 14), maxWidth: w * 0.42 }, leftSide ? { right: w - p.x + 16, alignItems: 'flex-end' } : { left: p.x + 16 }]}>
            {isCur ? (
              <LText font={labFonts.handBold} size={20} lh={20} color={C.pen}>
                {t('youAreHere')}
              </LText>
            ) : null}
            <LText font={isCur ? labFonts.serifBold : labFonts.serif} size={isCur ? 15 : 13} lh={isCur ? 18 : 16} color={color} numberOfLines={2} align={leftSide ? 'right' : 'left'}>
              {i === 0 ? persona.fromCity : it.step.id === 'arrivee' ? `${persona.toCity} · ${shortDate(it.date, lang)}` : isCur ? it.step.title : `${shortLabel(it.step)} · ${t('sNeeded').toLowerCase()}`}
            </LText>
          </View>
        );
      })}
    </Paper>
  );
}

// ─────────────────────────────── Page 3 : Ton entourage ───────────────────────────────

function PeoplePage({ w, h, onAsk }: { w: number; h: number; onAsk: () => void }) {
  const { s, t } = useLabContext();
  const m = s.mentor;
  return (
    <Paper w={w} h={h} n={3}>
      <View style={styles.pagePad}>
        <LText font={labFonts.serifBold} size={28} lh={32} color={C.ink}>
          {t('pagePeople')}
        </LText>
        <LText font={labFonts.hand} size={19} color={C.inkSoft}>
          {t('helper')}
        </LText>
        <View style={styles.polaroid}>
          <Tape rotate={-8} style={{ top: -12, left: 30 }} />
          <LinearGradient colors={[m.color, '#6D3BD8']} style={styles.photo}>
            <LText font={labFonts.serifBold} size={64} color="#FFFFFF">
              {m.firstName[0]}
            </LText>
          </LinearGradient>
          <LText font={labFonts.handBold} size={22} color={C.ink} style={{ marginTop: 8 }}>
            {m.firstName} · {m.from} → {m.city}
          </LText>
        </View>
        <LText font={labFonts.serifItalic} size={18} lh={25} color={C.ink} style={{ marginTop: 16 }}>
          {m.quote}
        </LText>
        <LText size={14} lh={20} color={C.inkSoft} style={{ marginTop: 8 }}>
          {t('helperLine', { name: m.firstName, from: m.from, city: m.city, topics: m.specialties.join(', ') })}
        </LText>
        <PressableScale onPress={() => toast(t('labOnly'), 'info')} style={[styles.ghost, { marginTop: 12 }]}>
          <LText font={labFonts.bodySemi} size={15} color={C.pen}>
            {t('write', { name: m.firstName })}
          </LText>
        </PressableScale>
        <PressableScale onPress={onAsk} style={[styles.note, { marginTop: 18, alignSelf: 'stretch', transform: [{ rotate: '-1deg' }] }]} accessibilityLabel={t('postit')}>
          <LText font={labFonts.handBold} size={20} lh={22} color={C.ink}>
            {t('postit')}
          </LText>
          <LText font={labFonts.hand} size={16} color={C.inkSoft}>
            — Dalili
          </LText>
        </PressableScale>
      </View>
    </Paper>
  );
}

/** Navigation du carnet : des mots, un soulignement à main levée, et le stylo pour écrire à Dalili. */
function CarnetNav({ onPen }: { onPen: () => void }) {
  const { t } = useLabContext();
  const insets = useSafeAreaInsets();
  const items = [t('navHome'), t('navJourney'), t('navMentors'), t('navCommunity')];
  return (
    <View style={[styles.nav, { paddingBottom: insets.bottom + 6 }]}>
      {items.map((label, i) => (
        <PressableScale key={label} haptic="select" onPress={() => (i === 0 ? undefined : toast(t('labOnly'), 'info'))} style={styles.navItem} accessibilityRole="tab" accessibilityState={{ selected: i === 0 }}>
          <LText font={i === 0 ? labFonts.serifBold : labFonts.serif} size={15} color={i === 0 ? C.ink : C.inkSoft} numberOfLines={1} adjustsFontSizeToFit>
            {label}
          </LText>
          {i === 0 ? <Underline width={52} /> : <View style={{ height: 8 }} />}
        </PressableScale>
      ))}
      <PressableScale haptic="press" onPress={onPen} style={styles.pen} accessibilityLabel={t('ask')}>
        <PenLine size={20} color={C.onPen} />
      </PressableScale>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.desk },
  bookWrap: { position: 'absolute' },
  sheetBehind: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: C.paperEdge, borderRadius: 18, borderTopLeftRadius: 4, borderBottomLeftRadius: 4, borderWidth: 1, borderColor: 'rgba(31,40,80,0.06)' },
  book: {
    flex: 1,
    borderRadius: 18,
    borderTopLeftRadius: 4,
    borderBottomLeftRadius: 4,
    overflow: 'hidden',
    shadowColor: '#3A2E12',
    shadowOpacity: 0.18,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 8 },
  },
  tab: { position: 'absolute', width: 40, height: 62, borderTopRightRadius: 10, borderBottomRightRadius: 10, alignItems: 'flex-end', justifyContent: 'center', paddingEnd: 8 },
  paper: { backgroundColor: C.paper, overflow: 'hidden' },
  spine: { position: 'absolute', top: 0, bottom: 0, width: 20 },
  folio: { position: 'absolute', bottom: 14, alignSelf: 'center' },
  ear: { position: 'absolute', bottom: 0 },
  pagePad: { paddingHorizontal: 22, paddingTop: 20 },
  dateRow: { flexDirection: 'row', alignItems: 'center' },
  postit: {
    position: 'absolute',
    top: 64,
    width: 104,
    padding: 10,
    paddingTop: 12,
    backgroundColor: C.postit,
    transform: [{ rotate: '3deg' }],
    shadowColor: '#6B5310',
    shadowOpacity: 0.16,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 4 },
  },
  need: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44 },
  needBox: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginStart: -9 },
  margin: { flexDirection: 'row', alignItems: 'center', gap: 4, marginStart: 44, marginTop: -4, transform: [{ rotate: '-2deg' }] },
  cta: { minHeight: 52, borderRadius: 14, backgroundColor: C.pen, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 10 },
  noteRow: { marginTop: 14, alignItems: 'flex-start' },
  note: { padding: 12, paddingHorizontal: 14, backgroundColor: '#FFFFFF', borderRadius: 4, transform: [{ rotate: '-1.5deg' }], borderWidth: 1, borderColor: 'rgba(31,40,80,0.08)', shadowColor: '#3A2E12', shadowOpacity: 0.08, shadowRadius: 5, shadowOffset: { width: 0, height: 3 } },
  pathLabel: { position: 'absolute' },
  polaroid: { alignSelf: 'center', marginTop: 18, padding: 10, paddingBottom: 12, backgroundColor: '#FFFFFF', transform: [{ rotate: '2deg' }], shadowColor: '#3A2E12', shadowOpacity: 0.16, shadowRadius: 10, shadowOffset: { width: 0, height: 6 }, alignItems: 'center' },
  photo: { width: 190, height: 170, alignItems: 'center', justifyContent: 'center' },
  ghost: { alignSelf: 'flex-start', minHeight: 44, paddingHorizontal: 16, borderRadius: 22, borderWidth: 1.5, borderColor: C.pen, justifyContent: 'center' },
  nav: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingTop: 8, gap: 4 },
  navItem: { flex: 1, alignItems: 'center', minHeight: 44, justifyContent: 'center' },
  pen: { width: 48, height: 48, borderRadius: 24, backgroundColor: C.pen, alignItems: 'center', justifyContent: 'center', shadowColor: C.pen, shadowOpacity: 0.3, shadowRadius: 10, shadowOffset: { width: 0, height: 5 } },
});
