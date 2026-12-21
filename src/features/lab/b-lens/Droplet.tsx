import { Blur, Canvas, Circle, ColorMatrix, Group, LinearGradient, Paint, vec } from '@shopify/react-native-skia';
import { Sparkles } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  measure,
  useAnimatedReaction,
  useAnimatedStyle,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
  type AnimatedRef,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { haptics } from '@/lib/haptics';
import { EASE_OUT } from '@/theme/motion';

import { LText } from '../shared/LText';
import { useLabContext } from '../store';
import { B, sys } from './theme';

const R = 27; // rayon de la goutte au repos
const DOCK_R = 29;
/** Part du chemin vers le centre de la cible quand la goutte la survole (aimant). */
const MAGNET = 0.34;

type Rect = { x: number; y: number; w: number; h: number };

type Props = {
  /** Les éléments sur lesquels on peut lâcher la goutte (mesurés sur le thread de l'interface au début du geste). */
  targets: AnimatedRef<Animated.View>[];
  /** Index de la cible survolée (-1 : aucune), lu par les cibles pour s'allumer. */
  hover: SharedValue<number>;
  /** Centre du dock (coordonnées écran). */
  dock: { x: number; y: number };
  onDrop: (index: number) => void;
  onTap: () => void;
};

/**
 * Geste signature de la direction B : la goutte Dalili.
 * Elle repose dans son dock, au bout de la barre de verre. Tirée du doigt, elle s'étire (pont liquide avec le dock,
 * deux gouttelettes de traîne), suit le doigt sans retard sur le thread de l'interface ; au-dessus d'un élément, elle
 * s'aimante vers son centre et l'élément s'allume (déclic `select`). Lâchée dessus, elle fond dans l'élément et
 * Dalili IA s'ouvre sur ce sujet ; lâchée ailleurs, elle revient au dock en ressort qui garde la vitesse du doigt.
 * Rendu : un seul Canvas Skia, flou + seuil d'alpha (effet « gooey »), redessiné seulement pendant le geste.
 */
export function Droplet({ targets, hover, dock, onDrop, onTap }: Props) {
  const { t } = useLabContext();
  const reduce = useReducedMotion();
  const { width, height } = useWindowDimensions();
  const fx = useSharedValue(dock.x);
  const fy = useSharedValue(dock.y);
  const r = useSharedValue(R);
  const pull = useSharedValue(0); // 0 → 1 : force de l'aimant
  const cx = useSharedValue(0);
  const cy = useSharedValue(0);
  const rects = useSharedValue<Rect[]>([]);
  const ripple = useSharedValue(0);
  const rippleAt = useSharedValue({ x: 0, y: 0 });
  const [hint, setHint] = useState(true);

  useEffect(() => {
    fx.set(dock.x);
    fy.set(dock.y);
  }, [dock.x, dock.y, fx, fy]);
  useEffect(() => {
    const id = setTimeout(() => setHint(false), 5200);
    return () => clearTimeout(id);
  }, []);

  // Position affichée : le doigt, tiré vers le centre de la cible survolée.
  const px = useDerivedValue(() => fx.get() + (cx.get() - fx.get()) * MAGNET * pull.get());
  const py = useDerivedValue(() => fy.get() + (cy.get() - fy.get()) * MAGNET * pull.get());
  const pos = useDerivedValue(() => vec(px.get(), py.get()));
  // Traîne : deux gouttelettes qui suivent avec du retard, pour que la goutte s'étire dans le sens du mouvement.
  const t1x = useSharedValue(dock.x);
  const t1y = useSharedValue(dock.y);
  const t2x = useSharedValue(dock.x);
  const t2y = useSharedValue(dock.y);
  const TAIL = { damping: 18, stiffness: 260, mass: 0.6 };
  useAnimatedReaction(
    () => [px.get(), py.get()] as const,
    ([x, y]) => {
      t1x.set(withSpring(x, TAIL));
      t1y.set(withSpring(y, TAIL));
      t2x.set(withSpring(t1x.get(), { ...TAIL, stiffness: 160 }));
      t2y.set(withSpring(t1y.get(), { ...TAIL, stiffness: 160 }));
    },
  );
  const t1 = useDerivedValue(() => vec(t1x.get(), t1y.get()));
  const t2 = useDerivedValue(() => vec(t2x.get(), t2y.get()));
  const r1 = useDerivedValue(() => r.get() * 0.62);
  const r2 = useDerivedValue(() => r.get() * 0.4);

  const findTarget = (x: number, y: number) => {
    'worklet';
    let best = -1;
    let area = Infinity;
    const list = rects.get();
    for (let i = 0; i < list.length; i++) {
      const q = list[i];
      if (q.w > 0 && x >= q.x - 10 && x <= q.x + q.w + 10 && y >= q.y - 10 && y <= q.y + q.h + 10 && q.w * q.h < area) {
        best = i;
        area = q.w * q.h;
      }
    }
    return best;
  };

  const pan = Gesture.Pan()
    .minDistance(3)
    .onBegin(() => {
      // Les cibles sont mesurées au début du geste : l'écran ne défile pas pendant qu'on tient la goutte.
      const list: Rect[] = [];
      for (let i = 0; i < targets.length; i++) {
        const m = measure(targets[i]);
        list.push(m ? { x: m.pageX, y: m.pageY, w: m.width, h: m.height } : { x: 0, y: 0, w: 0, h: 0 });
      }
      rects.set(list);
      r.set(withSpring(R * 0.92, { damping: 16, stiffness: 300 }));
    })
    .onStart(() => {
      scheduleOnRN(setHint, false);
      scheduleOnRN(haptics.tap);
    })
    .onChange((e) => {
      fx.set(fx.get() + e.changeX);
      fy.set(fy.get() + e.changeY);
      const i = findTarget(fx.get(), fy.get());
      if (i !== hover.get()) {
        hover.set(i);
        if (i >= 0) {
          const q = rects.get()[i];
          cx.set(q.x + q.w / 2);
          cy.set(q.y + q.h / 2);
          pull.set(withSpring(1, { damping: 20, stiffness: 220 }));
          scheduleOnRN(haptics.select);
        } else {
          pull.set(withSpring(0, { damping: 20, stiffness: 220 }));
        }
      }
    })
    .onEnd((e) => {
      const i = hover.get();
      if (i >= 0) {
        // Elle fond dans l'élément : vers son centre, rayon → 0, une onde s'étale ; puis elle renaît dans le dock.
        const tx = px.get();
        const ty = py.get();
        fx.set(tx);
        fy.set(ty);
        pull.set(0);
        rippleAt.set({ x: cx.get(), y: cy.get() });
        fx.set(withTiming(cx.get(), { duration: 220, easing: EASE_OUT }));
        fy.set(withTiming(cy.get(), { duration: 220, easing: EASE_OUT }));
        r.set(
          withTiming(0, { duration: 260, easing: Easing.in(Easing.quad) }, (done) => {
            if (!done) return;
            fx.set(dock.x);
            fy.set(dock.y);
            t1x.set(dock.x);
            t1y.set(dock.y);
            t2x.set(dock.x);
            t2y.set(dock.y);
            r.set(withDelay(420, withSpring(R, { damping: 18, stiffness: 160 })));
          }),
        );
        ripple.set(0);
        ripple.set(withDelay(160, withTiming(1, { duration: 620, easing: EASE_OUT })));
        scheduleOnRN(haptics.press);
        scheduleOnRN(onDrop, i);
        hover.set(-1);
      } else {
        // Retour au dock : ressort qui reprend la vitesse du doigt (pont liquide visible à l'arrivée).
        fx.set(withSpring(dock.x, { damping: 17, stiffness: 170, velocity: e.velocityX }));
        fy.set(withSpring(dock.y, { damping: 17, stiffness: 170, velocity: e.velocityY }));
        r.set(withSpring(R, { damping: 18, stiffness: 220 }));
      }
    })
    .onFinalize(() => {
      if (hover.get() < 0) pull.set(withTiming(0, { duration: 120 }));
    });

  const tap = Gesture.Tap()
    .maxDuration(260)
    .onEnd(() => {
      r.set(withSpring(R, { damping: 11, stiffness: 260 }));
      scheduleOnRN(haptics.tap);
      scheduleOnRN(onTap);
    });

  const gesture = Gesture.Exclusive(pan, tap);

  // Le seuil d'alpha transforme le flou en bord net : les cercles proches fusionnent comme un liquide.
  const goo = useMemo(
    () => (
      <Paint>
        <Blur blur={11} />
        <ColorMatrix matrix={[1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 22, -10]} />
      </Paint>
    ),
    [],
  );

  const handle = useAnimatedStyle(() => ({ transform: [{ translateX: px.get() - 34 }, { translateY: py.get() - 34 }] }));
  const icon = useAnimatedStyle(() => ({
    opacity: Math.min(1, r.get() / R),
    transform: [{ translateX: px.get() - 11 }, { translateY: py.get() - 11 }, { scale: Math.max(0.2, r.get() / R) }],
  }));
  const rippleStyle = useAnimatedStyle(() => ({
    opacity: ripple.get() > 0 && ripple.get() < 1 ? 0.5 * (1 - ripple.get()) : 0,
    transform: [{ translateX: rippleAt.get().x - 40 }, { translateY: rippleAt.get().y - 40 }, { scale: 0.4 + ripple.get() * 2.4 }],
  }));

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
        <Group layer={goo}>
          <LinearGradient start={vec(0, 0)} end={vec(width, height)} colors={[B.ai[0], B.ai[1]]} />
          <Circle cx={dock.x} cy={dock.y} r={DOCK_R} />
          <Circle c={t2} r={r2} />
          <Circle c={t1} r={r1} />
          <Circle c={pos} r={r} />
        </Group>
      </Canvas>
      <Animated.View pointerEvents="none" style={[styles.ripple, rippleStyle]} />
      <Animated.View pointerEvents="none" style={[styles.icon, icon]}>
        <Sparkles size={22} color="#FFFFFF" />
      </Animated.View>
      {hint && !reduce ? (
        <View pointerEvents="none" style={[styles.hint, { top: dock.y - 76, end: 16 }]}>
          <LText font={sys} weight="600" size={13} color={B.ink}>
            {t('dropHint')}
          </LText>
        </View>
      ) : null}
      <GestureDetector gesture={gesture}>
        <Animated.View
          style={[styles.handle, handle]}
          accessible
          accessibilityRole="button"
          accessibilityLabel={t('ask')}
          accessibilityHint={t('dropHint')}
        />
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  handle: { position: 'absolute', left: 0, top: 0, width: 68, height: 68, borderRadius: 34 },
  icon: { position: 'absolute', left: 0, top: 0 },
  ripple: { position: 'absolute', left: 0, top: 0, width: 80, height: 80, borderRadius: 40, borderWidth: 2, borderColor: B.aiInk },
  hint: {
    position: 'absolute',
    maxWidth: 230,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.92)',
    shadowColor: '#0B1233',
    shadowOpacity: 0.12,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
  },
});
