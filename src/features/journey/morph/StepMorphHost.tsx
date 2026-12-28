import { BlurView } from 'expo-blur';
import { useIsFocused } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { X } from 'lucide-react-native';
import { useEffect } from 'react';
import { BackHandler, Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  interpolateColor,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { PressableScale } from '@/components/ui/PressableScale';
import { useIsRTL, useT } from '@/i18n';
import { EASE_OUT, EASE_SHEET } from '@/theme/motion';
import { makeStyles, useTheme } from '@/theme/scheme';
import { motion } from '@/theme/tokens';

import { useJourneyStore } from '../store';
import { StepActions, StepBody, StepStampLayer, StepTags, useStepSheet } from '../components/StepDetail';
import { SHEET_GAP, SHEET_PAD, SHEET_RADIUS, SHEET_TITLE_TOP, unrecede } from './geometry';
import { StepMorphHeading } from './StepMorphHeading';
import { devGesture, morphProgress, ms, registerCloser, useMorph, type MorphOrigin, type Rect } from './state';

/** La teinte moyenne de la carte électrique : la feuille naît de cette couleur. */
const NIGHT = '#1C48DD';
const ABlur = Animated.createAnimatedComponent(BlurView);

/** La fermeture : départ doux, arrivée posée — la carte se range sous le doigt, sans heurt. */
const EASE_CLOSE = Easing.bezier(0.4, 0, 0.15, 1);
/** Le contenu de la fiche arrive quand elle est à moitié ouverte : on ne lit pas un texte qui bouge encore. */
const CONTENT_AT = Math.round(motion.morphOpen * 0.5);

/**
 * Monté au-dessus des onglets (barre comprise) : la fiche d'une démarche, quand une carte en ouvre une. Seuls les
 * onglets au premier plan l'affichent : un lien ou une notification peut empiler un second jeu d'onglets, et une
 * seule fiche doit s'ouvrir (celle que le doigt voit).
 */
export function StepMorphHost() {
  const open = useMorph((s) => s.open);
  const focused = useIsFocused();
  if (!open || !focused) return null;
  return <MorphSheet key={open.id} origin={open} />;
}

/**
 * Le geste signature. La carte touchée devient la fiche : son fond grandit jusqu'à la feuille, l'accueil recule
 * derrière (flou, voile, ×0,94), et le titre — même police, même largeur, même coupure — glisse de sa place dans
 * la carte à sa place en tête de la fiche. Le contenu arrive en cascade quand la fiche est presque posée.
 * Fermer (croix, glisser vers le bas, toucher l'accueil, retour Android, validation) rejoue tout à l'envers et
 * repose la carte exactement où elle était, sous le doigt. Mouvement réduit : un fondu, sans déplacement.
 */
function MorphSheet({ origin }: { origin: MorphOrigin }) {
  const { c } = useTheme();
  const styles = useStyles();
  const t = useT();
  const rtl = useIsRTL();
  const { width: W, height: H } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reduce = useReducedMotion();
  const finish = useMorph((s) => s.finish);
  const p = morphProgress;
  const content = useSharedValue(0);
  const fade = useSharedValue(reduce ? 0 : 1);
  const from = useSharedValue<{ card: Rect; title: Rect }>({ card: origin.card, title: origin.title });
  // Des valeurs partagées plutôt que des refs : la fermeture est aussi appelée depuis le geste (thread UI).
  const validated = useSharedValue(false);
  const closing = useSharedValue(false);
  const night = origin.upcomingIndex === undefined || !!origin.tint;
  const tint = origin.tint ?? NIGHT;
  const sheetTop = insets.top + SHEET_GAP;
  const headingWidth = Math.min(origin.title.width, W - 2 * SHEET_PAD);
  const titleTo = { x: rtl ? W - SHEET_PAD - headingWidth : SHEET_PAD, y: sheetTop + SHEET_TITLE_TOP };

  const end = (then?: () => void) => {
    p.set(0);
    finish(validated.get() || useJourneyStore.getState().overrides[origin.id] === true);
    then?.();
  };

  const close = async (then?: () => void) => {
    if (closing.get()) return;
    closing.set(true);
    // La carte a pu bouger pendant que la fiche était ouverte (données rafraîchies) : on vise sa place actuelle,
    // mesurée dans l'accueil qui recule, ramenée à l'échelle 1.
    content.set(withTiming(0, { duration: ms(motion.morphContentOut), easing: EASE_OUT }));
    const now = await origin.measure();
    if (now && now.card.width > 0) {
      const screen = { width: W, height: H };
      const s = now.card.width / origin.card.width;
      from.set({ card: unrecede(now.card, screen, s), title: unrecede(now.title, screen, s) });
    }
    if (reduce) {
      fade.set(
        withTiming(0, { duration: 200 }, (done) => {
          if (done) scheduleOnRN(end, then);
        }),
      );
      return;
    }
    // Fermée depuis la fiche posée : le contenu s'efface d'abord, puis tout rentre. Lâchée en plein glissé : la
    // fiche repart d'où le doigt l'a laissée, sur le temps qui reste.
    const k = p.get();
    p.set(
      withDelay(
        k > 0.999 ? ms(60) : 0,
        withTiming(0, { duration: ms(Math.max(220, motion.morphClose * k)), easing: EASE_CLOSE }, (done) => {
          if (done) scheduleOnRN(end, then);
        }),
      ),
    );
  };

  const s = useStepSheet(origin.id, (then) => void close(then));

  const missing = !s;
  useEffect(() => {
    // Une démarche qui n'existe plus (lien ancien) : rien à ouvrir.
    if (missing) return finish(false);
    const unregister = registerCloser((then) => void close(then));
    if (reduce) {
      content.set(1);
      fade.set(withTiming(1, { duration: 200 }));
    } else {
      p.set(withTiming(1, { duration: ms(motion.morphOpen), easing: EASE_SHEET }));
      content.set(withDelay(ms(CONTENT_AT), withTiming(1, { duration: ms(motion.morphContentIn), easing: EASE_OUT })));
    }
    // Développement : la suite du geste rejoué sans doigt (voir `devGesture`).
    const after = __DEV__ ? devGesture.after : null;
    devGesture.after = null;
    const dev = after
      ? setTimeout(() => (after === 'fermer' ? void close() : s?.markDone(() => {
            validated.set(true);
            void close();
          })), ms(motion.morphOpen) + 1200)
      : undefined;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      void close();
      return true;
    });
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') void close();
    };
    if (Platform.OS === 'web') window.addEventListener('keydown', onKey);
    return () => {
      if (Platform.OS === 'web') window.removeEventListener('keydown', onKey);
      p.set(0);
      if (useMorph.getState().open === origin) finish(false);
      clearTimeout(dev);
      unregister();
      back.remove();
    };
    // Une fois, à l'ouverture : `close` ne lit que des refs, des valeurs partagées et l'origine (fixe).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Glisser la tête de la fiche vers le bas : le haut de la fiche reste sous le doigt, image par image, et la
  // fiche se resserre vers sa carte. Lâchée assez loin (ou d'un coup sec), elle y retourne ; sinon elle remonte.
  const drag = Gesture.Pan()
    .enabled(!reduce)
    .activeOffsetY(8)
    .failOffsetX([-24, 24])
    .onUpdate((e) => {
      if (closing.get()) return;
      const range = Math.max(220, from.get().card.y - sheetTop);
      const dy = Math.max(0, e.translationY);
      p.set(Math.max(0, 1 - dy / range));
      content.set(1 - Math.min(1, dy / 160));
    })
    .onEnd((e) => {
      if (closing.get()) return;
      if (e.translationY > 110 || e.velocityY > 900) {
        scheduleOnRN(close);
        return;
      }
      const range = Math.max(220, from.get().card.y - sheetTop);
      p.set(withSpring(1, { ...motion.springFirm, velocity: -e.velocityY / range }));
      content.set(withTiming(1, { duration: 160 }));
    });

  const blur = useAnimatedProps(() => ({ intensity: 22 * (reduce ? fade.get() : p.get()) }));
  const backdrop = useAnimatedStyle(() => ({ opacity: reduce ? fade.get() : p.get() }));
  const layer = useAnimatedStyle(() => ({ opacity: reduce ? fade.get() : 1 }));
  const bg = useAnimatedStyle(() => {
    const k = reduce ? 1 : p.get();
    const { card } = from.get();
    const lerp = (a: number, b: number) => a + (b - a) * k;
    return {
      left: lerp(card.x, 0),
      top: lerp(card.y, sheetTop),
      width: lerp(card.width, W),
      // Le bas de la feuille dépasse de l'écran : ses coins arrondis ne se voient pas.
      height: lerp(card.height, H - sheetTop + SHEET_RADIUS),
      borderRadius: lerp(origin.radius, SHEET_RADIUS),
      // La carte principale est une nuit de verre : la feuille en sort et s'éclaircit en grandissant.
      backgroundColor: night ? interpolateColor(k, [0.08, 0.45], [tint, c.card]) : c.card,
      // Il apparaît en grandissant : à l'instant du toucher, c'est encore la carte qu'on voit.
      opacity: reduce ? 1 : interpolate(k, [0, 0.1], [0, 1], Extrapolation.CLAMP),
    };
  });
  const pale = useAnimatedStyle(() => ({ opacity: night && !reduce ? interpolate(p.get(), [0.1, 0.4], [1, 0], Extrapolation.CLAMP) : 0 }));
  const ink = useAnimatedStyle(() => ({ opacity: night && !reduce ? interpolate(p.get(), [0.1, 0.4], [0, 1], Extrapolation.CLAMP) : 1 }));
  const title = useAnimatedStyle(() => {
    const k = reduce ? 1 : p.get();
    const f = from.get().title;
    return { transform: [{ translateX: f.x + (titleTo.x - f.x) * k }, { translateY: f.y + (titleTo.y - f.y) * k }] };
  });
  // La fiche suit le haut de son fond (elle « porte » son contenu), et son contenu monte d'un rien en arrivant.
  const body = useAnimatedStyle(() => {
    const k = reduce ? 1 : p.get();
    return { opacity: content.get(), transform: [{ translateY: (1 - k) * (from.get().card.y - sheetTop) + (1 - content.get()) * 14 }] };
  });

  if (!s) return null;

  return (
    <Animated.View style={[StyleSheet.absoluteFill, layer]} accessibilityViewIsModal onAccessibilityEscape={() => void close()}>
      <StatusBar style="light" animated />
      {/* L'accueil se floute en reculant (le flou monte avec la fiche, il ne clignote pas). */}
      <ABlur animatedProps={blur} tint="dark" style={StyleSheet.absoluteFill} />
      <Animated.View style={[StyleSheet.absoluteFill, backdrop]}>
        <Pressable style={[StyleSheet.absoluteFill, styles.veil]} onPress={() => void close()} accessibilityLabel={t('common.close')} />
      </Animated.View>

      <Animated.View style={[styles.bg, bg]} pointerEvents="none" />

      <Animated.View style={[styles.sheet, { top: sheetTop }, body]}>
        <GestureDetector gesture={drag}>
          <View style={styles.head}>
            <View style={styles.grabber} />
            <View style={styles.kicker}>
              <StepTags s={s} />
              <PressableScale onPress={() => void close()} style={styles.close} hitSlop={8} accessibilityLabel={t('common.close')}>
                <X size={18} color={c.navy} strokeWidth={2.4} />
              </PressableScale>
            </View>
            {/* La place du titre : le vrai titre est celui qui a voyagé depuis la carte, posé par-dessus. */}
            <View style={{ height: origin.title.height + 18 }} />
          </View>
        </GestureDetector>
        <View style={{ flex: 1 }}>
          <ScrollView contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 120 }]} showsVerticalScrollIndicator={false}>
            <StepBody s={s} delay={CONTENT_AT} />
          </ScrollView>
          <LinearGradient colors={[c.card, `${c.card}00`]} style={styles.topFade} pointerEvents="none" />
        </View>
        <StepActions
          s={s}
          bottom={insets.bottom}
          delay={CONTENT_AT + 120}
          onStamped={() => {
            validated.set(true);
            void close();
          }}
        />
        <StepStampLayer s={s} />
      </Animated.View>

      <Animated.View
        style={[styles.title, { width: headingWidth }, title]}
        pointerEvents="none"
        accessible
        accessibilityLabel={origin.step.title}
        accessibilityRole="header">
        <Animated.View style={ink}>
          <StepMorphHeading step={origin.step} compact={!night} />
        </Animated.View>
        {night ? (
          <Animated.View style={[StyleSheet.absoluteFill, pale]}>
            <StepMorphHeading step={origin.step} color="#fff" />
          </Animated.View>
        ) : null}
      </Animated.View>
    </Animated.View>
  );
}

const useStyles = makeStyles(({ c }) => ({
  veil: { backgroundColor: 'rgba(5,8,26,0.32)' },
  bg: { position: 'absolute', backgroundColor: c.card },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  head: { paddingTop: 10, paddingHorizontal: SHEET_PAD, backgroundColor: c.card, borderTopLeftRadius: SHEET_RADIUS, borderTopRightRadius: SHEET_RADIUS },
  grabber: { alignSelf: 'center', width: 38, height: 5, borderRadius: 3, backgroundColor: c.line },
  // 10 + 5 + 9 + 34 + 8 = 66 : le titre tombe pile à `SHEET_TITLE_TOP`.
  kicker: { marginTop: 9, height: 34, marginBottom: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  close: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: c.fill },
  scroll: { paddingHorizontal: SHEET_PAD, paddingTop: 4, gap: 24 },
  topFade: { position: 'absolute', top: 0, left: 0, right: 0, height: 14 },
  title: { position: 'absolute', left: 0, top: 0 },
}));
