import { Canvas, DashPathEffect, Fill, Group, LinearGradient, Path, PathOp, Shader, Skia, vec } from '@shopify/react-native-skia';
import { BadgeCheck, Camera, RotateCcw, Stamp } from 'lucide-react-native';
import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  useAnimatedReaction,
  useAnimatedStyle,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { holoEffect, useDeviceTilt } from '@/components/brand/Holo';
import { LogoMark } from '@/components/brand/Logo';
import { skyEffect, useSkyUniforms } from '@/components/brand/StarField';
import { Avatar } from '@/components/ui/Avatar';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { useIsRTL } from '@/i18n';
import { haptics } from '@/lib/haptics';
import { EASE_OUT } from '@/theme/motion';
import { makeStyles, useTheme } from '@/theme/scheme';
import { depth, radius } from '@/theme/tokens';

const R = radius.xxl;
const NOTCH = 11;
/** Décalage max du ciel (points) quand le téléphone penche, comme sur le billet. */
const SKY_TILT = 22;

export type IdentityStat = { value: string; label: string; icon?: ReactNode };

type Props = {
  name: string;
  avatarUri?: string | null;
  /** « Casablanca → Paris » pour un étudiant, « Mentor vérifié·e à Paris » pour un mentor. */
  line: string;
  role: string;
  verified?: boolean;
  stats: IdentityStat[];
  /** Étudiant : où il en est (0 → 1), un filet sous les chiffres. */
  progress?: number;
  accent: string;
  onAvatar: () => void;
  avatarA11y: string;
  /** Le dos de la carte (le passeport de l'étudiant) : la carte se retourne au doigt ou avec le bouton. */
  back?: ReactNode;
  flipLabels?: { open: string; close: string; openA11y: string; closeA11y: string };
};

/**
 * La taille d'un fond Skia, prise de la mise en page et pas de `onSize` : celle-ci suit les transformations des
 * parents, et pendant que la carte se retourne le dessin rétrécissait une deuxième fois (le ciel se détachait du texte).
 */
function useLayoutSize() {
  const size = useSharedValue({ width: 0, height: 0 });
  const onLayout = (e: LayoutChangeEvent) => size.set({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height });
  return [size, onLayout] as const;
}

/**
 * Fond Skia : dégradé nuit, ciel étoilé et reflet holographique qui suivent l'inclinaison du téléphone, découpés
 * en vrai (coins arrondis + deux encoches de perforation au-dessus des chiffres, comme le billet du Parcours).
 */
function CardBackground({ cut, tilt, on }: { cut: SharedValue<number>; tilt: SharedValue<{ x: number; y: number }>; on: SharedValue<number> }) {
  const { gradients } = useTheme();
  const [size, onLayout] = useLayoutSize();
  const skyTilt = useDerivedValue(() => ({ x: tilt.get().x * SKY_TILT, y: tilt.get().y * SKY_TILT }));
  const sky = useSkyUniforms(size, { variant: 'card', tilt: skyTilt });
  const clip = useDerivedValue(() => {
    const { width: w, height: h } = size.get();
    const shape = Skia.Path.RRect(Skia.RRectXY(Skia.XYWHRect(0, 0, w, h), R, R));
    const y = cut.get();
    if (!y) return shape;
    const holes = Skia.PathBuilder.Make().addCircle(0, y, NOTCH).addCircle(w, y, NOTCH).detach();
    return Skia.Path.MakeFromOp(shape, holes, PathOp.Difference) ?? shape;
  });
  const perforation = useDerivedValue(() => {
    const { width: w } = size.get();
    const y = cut.get();
    return Skia.PathBuilder.Make().moveTo(NOTCH + 8, y).lineTo(w - NOTCH - 8, y).detach();
  });
  const end = useDerivedValue(() => vec(size.get().width, size.get().height));
  const holo = useDerivedValue(() => ({ res: [size.get().width, size.get().height], tilt: [tilt.get().x, tilt.get().y], on: on.get() }));
  return (
    <View style={StyleSheet.absoluteFill} onLayout={onLayout}>
      <Canvas style={StyleSheet.absoluteFill}>
        <Group clip={clip}>
          <Fill>
            <LinearGradient start={vec(0, 0)} end={end} colors={[...gradients.night]} />
          </Fill>
          {skyEffect ? (
            <Fill>
              <Shader source={skyEffect} uniforms={sky} />
            </Fill>
          ) : null}
          {holoEffect ? (
            <Fill>
              <Shader source={holoEffect} uniforms={holo} />
            </Fill>
          ) : null}
          <Path path={perforation} style="stroke" strokeWidth={1.5} color="rgba(255,255,255,0.22)">
            <DashPathEffect intervals={[5, 6]} />
          </Path>
        </Group>
      </Canvas>
    </View>
  );
}

/**
 * Fond de sécurité d'une page de passeport : deux familles de vagues fines qui se croisent (guilloche) et une
 * rosace ondulée à droite. Lignes d'un demi-point, à peine visibles : une texture, pas un motif.
 */
const GUILLOCHE = Skia.RuntimeEffect.Make(`
uniform float2 res;

half4 main(float2 p) {
  float a = 0.0;
  for (int k = 0; k < 2; k++) {
    float fk = float(k);
    float y = p.y + 7.0 * sin(p.x * 0.031 + fk * 2.1) + 3.0 * sin(p.x * 0.083 + fk * 0.7);
    float d = abs(fract(y / 10.0 + fk * 0.5) - 0.5) * 10.0;
    a += (1.0 - smoothstep(0.0, 0.7, d)) * 0.07;
  }
  float2 c = p - float2(res.x * 0.8, res.y * 0.55);
  float r = length(c);
  float rr = r + 2.5 * sin(atan(c.y, c.x) * 12.0);
  float dr = abs(fract(rr / 9.0) - 0.5) * 9.0;
  a += (1.0 - smoothstep(0.0, 0.7, dr)) * 0.07 * (1.0 - smoothstep(40.0, 120.0, r));
  return half4(half3(0.75, 0.82, 1.0) * a, a);
}`);

/** Le dos : même découpe que le recto (coins, encoches à la même hauteur), même nuit, le guilloché en plus. */
function BackBackground({ cut }: { cut: SharedValue<number> }) {
  const { gradients } = useTheme();
  const [size, onLayout] = useLayoutSize();
  const clip = useDerivedValue(() => {
    const { width: w, height: h } = size.get();
    const shape = Skia.Path.RRect(Skia.RRectXY(Skia.XYWHRect(0, 0, w, h), R, R));
    const y = cut.get();
    if (!y) return shape;
    const holes = Skia.PathBuilder.Make().addCircle(0, y, NOTCH).addCircle(w, y, NOTCH).detach();
    return Skia.Path.MakeFromOp(shape, holes, PathOp.Difference) ?? shape;
  });
  const end = useDerivedValue(() => vec(size.get().width, size.get().height));
  const res = useDerivedValue(() => ({ res: [size.get().width, size.get().height] }));
  return (
    <View style={StyleSheet.absoluteFill} onLayout={onLayout}>
      <Canvas style={StyleSheet.absoluteFill}>
        <Group clip={clip}>
          <Fill>
            <LinearGradient start={vec(0, 0)} end={end} colors={[...gradients.night]} />
          </Fill>
          {GUILLOCHE ? (
            <Fill>
              <Shader source={GUILLOCHE} uniforms={res} />
            </Fill>
          ) : null}
        </Group>
      </Canvas>
    </View>
  );
}

/**
 * Le retournement : la face tourne sur son axe vertical, en perspective. `back` : le verso, décalé d'un demi-tour.
 * Les fonds Skia prennent leur taille de la mise en page (`useLayoutSize`), sinon ils rétrécissaient deux fois.
 */
function turnStyle(f: number, back = false) {
  'worklet';
  const deg = f * 180 - (back ? (f >= 0 ? 180 : -180) : 0);
  return [{ perspective: depth.perspective * 1.6 }, { rotateY: `${deg}deg` }];
}

/** Le petit bouton de verre en haut à droite : « Passeport » au recto, « Ma carte » au verso. */
function FlipChip({ label, a11y, icon, onPress }: { label: string; a11y: string; icon: ReactNode; onPress: () => void }) {
  const { c } = useTheme();
  const styles = useStyles();
  return (
    <PressableScale haptic={false} onPress={onPress} hitSlop={8} accessibilityRole="button" accessibilityLabel={a11y} style={styles.chip}>
      {icon}
      <Text variant="caption" color={c.white}>
        {label}
      </Text>
    </PressableScale>
  );
}

/**
 * La carte DALILI du Profil : qui tu es, d'où tu pars et où tu vas, et tes chiffres sous la perforation.
 * Elle penche légèrement avec le téléphone et son reflet s'allume à l'ouverture (immobile si le mouvement est réduit).
 */
export function IdentityCard({ name, avatarUri, line, role, verified, stats, progress, accent, onAvatar, avatarA11y, back, flipLabels }: Props) {
  const { c, gradients } = useTheme();
  const styles = useStyles();
  const reduce = useReducedMotion();
  const rtl = useIsRTL();
  const tilt = useDeviceTilt();
  const on = useSharedValue(reduce ? 0.5 : 0);
  const cut = useSharedValue(0);
  const fill = useSharedValue(reduce ? (progress ?? 0) : 0);
  // Le retournement : 0 = recto, ±1 = verso (la carte tourne du côté où on la pousse).
  const flip = useSharedValue(0);
  const from = useSharedValue(0);
  const width = useSharedValue(1);
  const [showBack, setShowBack] = useState(false);
  const flippable = !!back && !!flipLabels;

  // Passé la tranche (90°), la face visible change : on la rend touchable et lisible, avec un petit déclic.
  useAnimatedReaction(
    () => Math.abs(flip.get()) >= 0.5,
    (now, before) => {
      if (before === null || now === before) return;
      scheduleOnRN(setShowBack, now);
      scheduleOnRN(haptics.select);
    },
  );

  // Le doigt est en jeu : un ressort qui reprend la vitesse du geste, sans rebond visible.
  const settle = (target: number, velocity = 0) => {
    'worklet';
    flip.set(reduce ? withTiming(target, { duration: 220 }) : withSpring(target, { velocity, dampingRatio: 0.88, duration: 620 }));
  };
  const turn = () => settle(Math.abs(flip.get()) >= 0.5 ? 0 : 1);

  const dir = rtl ? -1 : 1;
  const pan = Gesture.Pan()
    .enabled(flippable)
    .activeOffsetX([-12, 12])
    .failOffsetY([-12, 12])
    .onStart(() => {
      cancelAnimation(flip);
      from.set(flip.get());
    })
    .onUpdate((e) => {
      // Une largeur de carte de glissé = un demi-tour : la carte suit le doigt.
      flip.set(Math.max(-1, Math.min(1, from.get() - (dir * e.translationX) / width.get())));
    })
    .onEnd((e) => {
      const v = -(dir * e.velocityX) / width.get();
      const projected = flip.get() + v * 0.12;
      settle(Math.abs(projected) >= 0.5 ? Math.sign(projected) : 0, v);
    });

  // Mouvement réduit : un fondu d'une face à l'autre, sans rotation.
  const front = useAnimatedStyle(() => {
    const f = flip.get();
    return reduce ? { opacity: 1 - Math.abs(f) } : { opacity: Math.abs(f) < 0.5 ? 1 : 0, transform: turnStyle(f) };
  });
  const backFace = useAnimatedStyle(() => {
    const f = flip.get();
    return reduce ? { opacity: Math.abs(f) } : { opacity: Math.abs(f) >= 0.5 ? 1 : 0, transform: turnStyle(f, true) };
  });

  useEffect(() => {
    if (reduce) return;
    // La carte s'allume une fois posée, puis le filet de progression se remplit.
    on.set(withDelay(350, withTiming(0.6, { duration: 1000, easing: EASE_OUT })));
  }, [reduce, on]);
  useEffect(() => {
    fill.set(reduce ? (progress ?? 0) : withDelay(500, withTiming(progress ?? 0, { duration: 1100, easing: EASE_OUT })));
  }, [reduce, fill, progress]);

  const lean = useAnimatedStyle(() => ({
    transform: [{ perspective: depth.perspective }, { rotateY: `${tilt.get().x * depth.tilt * 0.6}deg` }, { rotateX: `${-tilt.get().y * depth.tilt * 0.6}deg` }],
  }));
  const bar = useAnimatedStyle(() => ({ transform: [{ scaleX: Math.max(0.0001, fill.get()) }] }));

  const card = (
    <Animated.View style={[styles.card, lean]} onLayout={(e) => width.set(Math.max(1, e.nativeEvent.layout.width))}>
      <Animated.View
        style={[styles.face, front]}
        pointerEvents={showBack ? 'none' : 'auto'}
        accessibilityElementsHidden={showBack}
        importantForAccessibility={showBack ? 'no-hide-descendants' : 'auto'}>
        <CardBackground cut={cut} tilt={tilt} on={on} />
        <View
          style={styles.top}
          onLayout={(e) => {
            cut.set(e.nativeEvent.layout.y + e.nativeEvent.layout.height);
          }}>
          <View style={styles.brand}>
            <LogoMark size={22} color={c.white} />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              {flippable ? <FlipChip label={flipLabels.open} a11y={flipLabels.openA11y} icon={<Stamp size={13} color={c.white} />} onPress={turn} /> : null}
              <View style={styles.role}>
                {verified ? <BadgeCheck size={13} color={c.mentorGlow} /> : null}
                <Text variant="caption" color={c.white}>
                  {role}
                </Text>
              </View>
            </View>
          </View>
          <View style={styles.identity}>
            <PressableScale onPress={onAvatar} accessibilityRole="button" accessibilityLabel={avatarA11y}>
              <Avatar name={name || '?'} uri={avatarUri} size={68} ring="rgba(255,255,255,0.9)" />
              <View style={[styles.camera, { backgroundColor: accent, borderColor: gradients.night[1] }]}>
                <Camera size={13} color={c.white} />
              </View>
            </PressableScale>
            <View style={{ flex: 1, gap: 3 }}>
              <Text variant="h1" color={c.white} numberOfLines={2}>
                {name}
              </Text>
              <Text variant="small" color="rgba(255,255,255,0.75)" numberOfLines={1}>
                {line}
              </Text>
            </View>
          </View>
        </View>
        <View style={styles.stub}>
          {progress !== undefined ? (
            <View style={styles.track} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              <Animated.View style={[styles.fill, { backgroundColor: c.electricLight }, bar]} />
            </View>
          ) : null}
          <View style={{ flexDirection: 'row' }}>
            {stats.map((s, i) => (
              <View key={s.label} style={[styles.stat, i > 0 && styles.statSep]} accessible accessibilityLabel={`${s.value} ${s.label}`}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                  {s.icon}
                  <Text variant="h2" color={c.white}>
                    {s.value}
                  </Text>
                </View>
                <Text variant="caption" color="rgba(255,255,255,0.7)" numberOfLines={1}>
                  {s.label}
                </Text>
              </View>
            ))}
          </View>
        </View>
      </Animated.View>
      {flippable ? (
        <Animated.View
          style={[StyleSheet.absoluteFill, styles.face, backFace]}
          pointerEvents={showBack ? 'auto' : 'none'}
          accessibilityElementsHidden={!showBack}
          importantForAccessibility={showBack ? 'auto' : 'no-hide-descendants'}>
          <BackBackground cut={cut} />
          {back}
          <View style={styles.backChip}>
            <FlipChip label={flipLabels.close} a11y={flipLabels.closeA11y} icon={<RotateCcw size={13} color={c.white} />} onPress={turn} />
          </View>
        </Animated.View>
      ) : null}
    </Animated.View>
  );

  return flippable ? <GestureDetector gesture={pan}>{card}</GestureDetector> : card;
}

const useStyles = makeStyles(({ c, shadow }) => ({
  card: { borderRadius: R, ...shadow.md, shadowColor: '#0A0F3A', shadowOpacity: 0.28 },
  // Une face cachée ne se dessine pas à l'envers (en plus de l'opacité, qui bascule à la tranche).
  face: { backfaceVisibility: 'hidden' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.pill, backgroundColor: 'rgba(255,255,255,0.14)', borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.28)' },
  backChip: { position: 'absolute', top: 20, end: 20 },
  top: { padding: 20, paddingBottom: 22, gap: 18 },
  brand: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  role: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.pill, backgroundColor: 'rgba(255,255,255,0.14)' },
  identity: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  camera: { position: 'absolute', end: -2, bottom: -2, width: 28, height: 28, borderRadius: 14, borderWidth: 2.5, alignItems: 'center', justifyContent: 'center' },
  stub: { paddingHorizontal: 20, paddingTop: 18, paddingBottom: 18, gap: 14 },
  track: { height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.16)', overflow: 'hidden' },
  fill: { height: 4, borderRadius: 2, width: '100%', transformOrigin: 'left' },
  stat: { flex: 1, alignItems: 'center', gap: 2 },
  statSep: { borderStartWidth: StyleSheet.hairlineWidth, borderStartColor: 'rgba(255,255,255,0.2)' },
}));
