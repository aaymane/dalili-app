import * as WebBrowser from 'expo-web-browser';
import { ArrowRight, ChevronsRight, Info } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  interpolate,
  ReduceMotion,
  useAnimatedReaction,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { PressableScale } from '@/components/ui/PressableScale';
import { InkStamp, StampBurst } from '@/features/journey/components/InkStamp';
import { haptics } from '@/lib/haptics';
import { EASE_OUT } from '@/theme/motion';
import { motion } from '@/theme/tokens';

import { shortDate } from '../copy';
import type { LabStep } from '../scenario';
import { shortLabel } from '../scenario';
import type { AskTopic } from '../shared/ask';
import { labFonts } from '../shared/fonts';
import { LText } from '../shared/LText';
import { useLabContext } from '../store';
import { A } from './theme';

const HOLES = 18;
const STUB_H = 66;
const TEETH = 7; // hauteur des dents de papier déchiré
/** Au-delà de cette part déchirée (ou d'un geste vif), le talon part. */
const TEAR_AT = 0.62;

type Props = {
  item: LabStep;
  index: number;
  total: number;
  onAsk: (topic: AskTopic) => void;
  /** Le talon est tombé, le tampon s'abat : le tableau peut passer la ligne à « FAIT ». */
  onStamp: () => void;
  /** Appelé quand la carte est partie : l'étape est faite. */
  onBoarded: () => void;
};

/**
 * L'étape en cours en carte d'embarquement. Geste signature : détacher le talon.
 * Le doigt tire le talon le long des perforations ; chaque trou franchi donne un déclic (haptique `select`),
 * le talon pivote sur son attache et le papier se déchire en dents. Lâché au-delà de 62 % (ou d'un coup sec), il
 * tombe avec la gravité, le tampon « EMBARQUÉ » s'abat, la carte s'en va et la suivante arrive. En deçà, il se
 * recolle en ressort qui garde la vitesse du doigt. Tout tourne sur le thread de l'interface.
 * Accessibilité : le talon est un bouton (« Marquer … comme fait »), le geste n'est jamais le seul chemin.
 */
export function BoardingPass({ item, index, total, onAsk, onStamp, onBoarded }: Props) {
  const { t, lang, rtl } = useLabContext();
  const reduce = useReducedMotion();
  const [w, setW] = useState(0);
  const [stamped, setStamped] = useState(false);

  const tear = useSharedValue(0); // 0 → 1 : part déchirée
  const fall = useSharedValue(0); // 0 → 1 : chute du talon détaché
  const leave = useSharedValue(0); // 0 → 1 : la carte part
  const lastHole = useSharedValue(0);
  const width = useSharedValue(1);
  const dir = rtl ? -1 : 1;

  const onLayout = (e: LayoutChangeEvent) => {
    const lw = e.nativeEvent.layout.width;
    setW(lw);
    width.set(lw);
  };

  const depart = () => {
    leave.set(
      withTiming(1, { duration: 320, easing: Easing.in(Easing.quad), reduceMotion: ReduceMotion.System }, (done) => {
        if (done) scheduleOnRN(onBoarded);
      }),
    );
  };
  const land = () => {
    haptics.success();
    setStamped(true);
    // Le tableau change après l'impact du tampon, pas dans la même image (mesuré : ~40 ms de plus au contact).
    setTimeout(onStamp, 280);
  };

  // Le talon se détache : fin de la déchirure, puis chute avec la gravité (accélération), tampon à l'atterrissage.
  const detach = () => {
    'worklet';
    lastHole.set(HOLES);
    tear.set(withTiming(1, { duration: 110, easing: EASE_OUT }));
    fall.set(
      withTiming(1, { duration: reduce ? 220 : 720, easing: Easing.in(Easing.quad), reduceMotion: ReduceMotion.Never }, (done) => {
        if (done) scheduleOnRN(land);
      }),
    );
  };
  const complete = () => {
    'worklet';
    detach();
    scheduleOnRN(haptics.press);
  };
  /** Même chose depuis le lecteur d'écran (thread JS). */
  const completeFromA11y = () => {
    haptics.press();
    detach();
  };

  // Un déclic par trou franchi en déchirant (pas en recollant).
  useAnimatedReaction(
    () => Math.floor(tear.get() * HOLES),
    (hole, prev) => {
      if (prev != null && hole > prev && hole > lastHole.get() && fall.get() === 0) {
        lastHole.set(hole);
        scheduleOnRN(haptics.select);
      }
      if (hole === 0) lastHole.set(0);
    },
  );

  const pan = Gesture.Pan()
    .activeOffsetX([-10, 10])
    .failOffsetY([-14, 14])
    .onChange((e) => {
      if (fall.get() > 0) return;
      const next = tear.get() + (e.changeX * dir) / (width.get() * 0.82);
      tear.set(Math.min(1, Math.max(0, next)));
    })
    .onEnd((e) => {
      if (fall.get() > 0) return;
      if (tear.get() > TEAR_AT || e.velocityX * dir > 900) complete();
      else tear.set(withSpring(0, { ...motion.springFirm, velocity: (-e.velocityX * dir) / width.get() }));
    });

  // Le talon pivote sur son attache (le bout pas encore déchiré) ; détaché, il tombe en tournant.
  const stub = useAnimatedStyle(() => {
    const p = tear.get();
    const f = fall.get();
    return {
      opacity: 1 - interpolate(f, [0.55, 1], [0, 1], 'clamp'),
      transform: [
        { translateX: dir * (p * 26 + f * 90) },
        { translateY: p * 6 + f * f * 520 },
        { rotate: `${dir * -(p * 7.5 + f * 26)}deg` },
      ],
    };
  });
  const body = useAnimatedStyle(() => {
    const l = leave.get();
    // La carte se soulève d'un rien pendant qu'on tire (le papier tend), puis part vers le haut.
    return {
      opacity: 1 - l,
      transform: [{ perspective: 900 }, { translateY: -l * 40 }, { rotateX: `${tear.get() * 2.2 * (1 - fall.get())}deg` }, { scale: 1 - l * 0.04 }],
    };
  });
  const hint = useAnimatedStyle(() => ({ opacity: 1 - Math.min(1, tear.get() * 3) }));

  const due = shortDate(item.date, lang).toUpperCase();
  const grid = [
    { k: t('gate'), v: shortLabel(item.step) },
    { k: t('boardBefore'), v: due },
    { k: t('time'), v: `${item.step.minutes} MIN` },
    { k: t('left'), v: `${Math.max(item.inDays, 0)} ${lang === 'en' ? 'D' : lang === 'ar' ? 'يومًا' : 'J'}` },
  ];
  const terms = item.step.terms ?? [];

  return (
    <Animated.View style={[styles.wrap, body]} onLayout={onLayout}>
      {/* Corps de la carte */}
      <View style={styles.body}>
        <View style={styles.top}>
          <LText font={labFonts.mono} size={10.5} tracking={1.4} color={A.paperSub} upper>
            {t('pass')}
          </LText>
          <LText font={labFonts.mono} size={10.5} tracking={1.4} color={A.paperSub} upper>
            {t('stepOf', { i: String(index).padStart(2, '0'), n: total })}
          </LText>
        </View>

        <LText font={labFonts.signage} size={36} lh={37} tracking={-0.4} color={A.paperInk} style={{ marginTop: 14 }} accessibilityRole="header">
          {item.step.title}
        </LText>

        <View style={styles.tags}>
          {item.step.tags.map((tag) => {
            const term = terms.find((x) => x === tag);
            return term ? (
              <PressableScale
                key={tag}
                onPress={() => onAsk({ kind: 'step', step: item })}
                style={[styles.tag, styles.tagLink]}
                accessibilityLabel={t('qTerm', { term: tag })}
                hitSlop={8}>
                <LText font={labFonts.monoBold} size={11} tracking={0.8} color={A.action}>
                  {tag}
                </LText>
                <Info size={12} color={A.action} />
              </PressableScale>
            ) : (
              <View key={tag} style={styles.tag}>
                <LText font={labFonts.monoBold} size={11} tracking={0.8} color={A.paperInk}>
                  {tag}
                </LText>
              </View>
            );
          })}
        </View>

        <View style={styles.grid}>
          {grid.map((g) => (
            <View key={g.k} style={{ flex: 1, minWidth: 0 }}>
              <LText font={labFonts.mono} size={9.5} tracking={1.2} color={A.paperSub} upper numberOfLines={1}>
                {g.k}
              </LText>
              <LText font={labFonts.signage} size={22} lh={26} color={A.paperInk} numberOfLines={1} adjustsFontSizeToFit>
                {g.v}
              </LText>
            </View>
          ))}
        </View>
        <LText font={labFonts.mono} size={10} lh={14} color={A.paperSub} style={{ marginTop: 6 }}>
          {t('suggested')}
        </LText>

        <LText size={15} lh={22} color={A.paperInk} style={{ marginTop: 14 }}>
          {item.step.why}
        </LText>

        <PressableScale
          haptic="press"
          onPress={() => item.step.action.url && WebBrowser.openBrowserAsync(item.step.action.url)}
          style={styles.cta}
          accessibilityHint={t('openOfficial')}>
          <LText font={labFonts.signage} size={19} tracking={0.2} color={A.onAction} style={{ flex: 1 }}>
            {item.step.action.label}
          </LText>
          <ArrowRight size={20} color={A.onAction} style={rtl ? { transform: [{ scaleX: -1 }] } : undefined} />
        </PressableScale>

        {/* Dents du bord bas du corps : invisibles tant que le talon est attaché (même papier). */}
        {w > 0 ? <Teeth width={w} down /> : null}
      </View>

      {/* Perforation : encoches latérales + trous qui laissent voir la nuit. */}
      <View style={styles.perf} pointerEvents="none">
        <View style={[styles.notch, { left: -11 }]} />
        <View style={[styles.notch, { right: -11 }]} />
        <View style={styles.holes}>
          {Array.from({ length: HOLES }, (_, i) => (
            <View key={i} style={styles.hole} />
          ))}
        </View>
      </View>

      {/* Talon */}
      <GestureDetector gesture={pan}>
        <Animated.View
          style={[styles.stub, { transformOrigin: rtl ? 'left top' : 'right top' }, stub]}
          accessible
          accessibilityRole="button"
          accessibilityLabel={t('tearA11y', { step: item.step.title })}
          accessibilityActions={[{ name: 'activate' }]}
          onAccessibilityAction={completeFromA11y}>
          {w > 0 ? <Teeth width={w} /> : null}
          <Animated.View style={[styles.stubRow, hint]}>
            <ChevronsRight size={18} color={A.paperSub} style={rtl ? { transform: [{ scaleX: -1 }] } : undefined} />
            <LText font={labFonts.signageSemi} size={17} color={A.paperInk} style={{ flex: 1 }}>
              {t('tear')}
            </LText>
            <Barcode seed={item.step.id} />
          </Animated.View>
        </Animated.View>
      </GestureDetector>

      {/* Tampon déjà dessiné une fois, invisible : son shader est compilé avant le geste (sinon, à-coup au contact). */}
      <View style={[styles.stamp, styles.warm]} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <InkStamp label={t('boarded').toUpperCase()} line="·" ink="#1C7A57" size="lg" wear={{ paper: A.paper }} />
      </View>
      {stamped ? (
        <View style={styles.stamp} pointerEvents="none">
          <StampBurst
            label={t('boarded').toUpperCase()}
            line={`${shortDate(new Date(), lang).toUpperCase()} · ${shortLabel(item.step)}`}
            ink="#1C7A57"
            size="lg"
            rotate={-9}
            hold={520}
            wear={{ paper: A.paper }}
            onDone={depart}
          />
        </View>
      ) : null}
    </Animated.View>
  );
}

/** Bord de papier déchiré (dents irrégulières mais stables), en haut du talon ou en bas du corps. */
function Teeth({ width, down }: { width: number; down?: boolean }) {
  const n = Math.round(width / 9);
  let d = `M0 ${TEETH} `;
  for (let i = 0; i <= n; i++) {
    const x = (i / n) * width;
    const jitter = ((i * 37) % 7) / 7; // pseudo-aléatoire stable
    const y = i % 2 === 0 ? TEETH : jitter * 3;
    d += `L${x.toFixed(1)} ${y.toFixed(1)} `;
  }
  d += `L${width} ${TEETH} Z`;
  return (
    <Svg
      width={width}
      height={TEETH}
      style={[{ position: 'absolute', left: 0 }, down ? { bottom: -TEETH + 1, transform: [{ scaleY: -1 }] } : { top: -TEETH + 1 }]}
      pointerEvents="none">
      <Path d={d} fill={A.paper} />
    </Svg>
  );
}

/** Code-barres décoratif, dérivé de l'identifiant de l'étape (toujours le même pour une étape). */
function Barcode({ seed }: { seed: string }) {
  const bars = Array.from({ length: 22 }, (_, i) => ((seed.charCodeAt(i % seed.length) * (i + 3)) % 5) + 1);
  return (
    <View style={styles.barcode} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {bars.map((b, i) => (
        <View key={i} style={{ width: b > 3 ? 2.5 : 1.2, height: 30, backgroundColor: A.paperInk, opacity: b > 1 ? 0.9 : 0.25 }} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginHorizontal: 20 },
  body: {
    backgroundColor: A.paper,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 22,
  },
  top: { flexDirection: 'row', justifyContent: 'space-between' },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, minHeight: 30, borderRadius: 8, borderWidth: 1, borderColor: A.paperLine },
  tagLink: { borderColor: 'rgba(47,107,255,0.35)', backgroundColor: 'rgba(47,107,255,0.07)' },
  grid: { flexDirection: 'row', gap: 12, marginTop: 18, paddingTop: 14, borderTopWidth: 1, borderTopColor: A.paperLine },
  cta: {
    marginTop: 18,
    minHeight: 56,
    borderRadius: 16,
    backgroundColor: A.action,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    shadowColor: A.action,
    shadowOpacity: 0.35,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
  },
  perf: { height: 0, zIndex: 2 },
  notch: { position: 'absolute', top: -11, width: 22, height: 22, borderRadius: 11, backgroundColor: A.night },
  holes: { position: 'absolute', left: 18, right: 18, top: -2.5, flexDirection: 'row', justifyContent: 'space-between' },
  hole: { width: 5, height: 5, borderRadius: 2.5, backgroundColor: A.night },
  stub: {
    height: STUB_H,
    backgroundColor: A.paper,
    borderBottomLeftRadius: 26,
    borderBottomRightRadius: 26,
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  stubRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  barcode: { flexDirection: 'row', alignItems: 'center', gap: 1.6 },
  // Le tampon tombe là où l'œil est : juste au-dessus des perforations, à côté du doigt qui vient de tirer.
  stamp: { position: 'absolute', left: 0, right: 0, bottom: STUB_H + 28, alignItems: 'center' },
  warm: { opacity: 0.001 },
});
