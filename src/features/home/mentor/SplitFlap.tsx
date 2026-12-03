import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming, Extrapolation } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { Text } from '@/components/ui/Text';
import { haptics } from '@/lib/haptics';
import { EASE_IN_OUT, EASE_OUT } from '@/theme/motion';
import { fonts } from '@/theme/tokens';

/**
 * Le tableau des arrivées d'un aéroport, en petit : chaque chiffre est une tuile coupée en deux sur sa charnière.
 * Quand la valeur change, la moitié haute tombe (rotation en perspective autour de la charnière) et la moitié
 * basse du nouveau chiffre vient se poser. À l'apparition, quelques chiffres défilent avant le bon, en cascade de
 * gauche à droite. Tout tourne sur le thread de l'interface ; le JS ne fait que passer au chiffre suivant (≤ 6 fois).
 * Réduction des animations : le chiffre est directement le bon, sans rotation.
 */

const DIGITS = '0123456789';
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
/** Glyphe par défaut : un blanc à peine bleuté, comme les palettes d'un vrai tableau. */
const INK = '#F6F7FF';
/** Volet rapide (chiffres qui défilent) et volet final (le bon chiffre se pose, plus lentement). */
const FAST = 120;
const FINAL = 340;
const PERSPECTIVE = 340;

/** `shadow` : rayon de l'ombre portée des petites tuiles (les grandes gardent l'ombre profonde du tableau). */
export type FlapTileSize = { w: number; h: number; font: number; r: number; gap: number; shadow?: number };
type Size = FlapTileSize;
/**
 * `xl` : un nombre seul (le héros) ; `time` : une heure « 18:30 » qui tient dans la largeur d'un téléphone ;
 * `ticket` / `ticketSm` : le compte à rebours sur le talon du billet (deux chiffres, ou trois et plus).
 */
export const FLAP_SIZES = {
  xl: { w: 92, h: 128, font: 92, r: 18, gap: 10 },
  time: { w: 64, h: 92, font: 64, r: 13, gap: 6 },
  lg: { w: 50, h: 70, font: 46, r: 10, gap: 5 },
  ticket: { w: 26, h: 38, font: 27, r: 6, gap: 3, shadow: 4 },
  ticketSm: { w: 19, h: 28, font: 20, r: 5, gap: 2, shadow: 3 },
} satisfies Record<string, Size>;

/**
 * `board` : à l'apparition, quelques chiffres défilent avant le bon, en cascade (le tableau qui s'allume).
 * `counter` : le chiffre est déjà là ; quand la valeur change, un seul volet tombe, droit sur le bon chiffre
 * (un compte à rebours ne passe pas par des chiffres au hasard).
 */
export type FlapMode = 'board' | 'counter';
export type FlapSize = keyof typeof FLAP_SIZES;

/** Les caractères qu'une tuile fait défiler avant le bon : des chiffres pour un chiffre, des lettres pour une lettre
 * (accents compris : « É » arrive après des lettres sans accent). Rien pour un espace ou une ponctuation. */
const poolFor = (ch: string) => (DIGITS.includes(ch) ? DIGITS : ch.toLowerCase() !== ch.toUpperCase() ? LETTERS : null);

const randomFrom = (pool: string, not: string) => {
  let d = not;
  while (d === not) d = pool[Math.floor(Math.random() * pool.length)];
  return d;
};

/** Une moitié de tuile : le glyphe entier, coupé à la charnière (haut ou bas), sur un dégradé de lumière venue d'en haut. */
function Half({ char, size, part, color }: { char: string; size: Size; part: 'top' | 'bottom'; color: string }) {
  return (
    <View style={[styles.half, { height: size.h / 2 }, part === 'top' ? styles.halfTop : styles.halfBottom]}>
      <LinearGradient colors={part === 'top' ? TOP : BOTTOM} style={StyleSheet.absoluteFill} />
      <Text
        allowFontScaling={false}
        style={[
          styles.glyph,
          { color, fontSize: size.font, lineHeight: size.h, height: size.h, width: size.w, top: part === 'top' ? 0 : -size.h / 2 },
        ]}>
        {char}
      </Text>
    </View>
  );
}

function FlapTile({
  char,
  delay,
  size,
  mode,
  tick,
  color,
}: {
  char: string;
  delay: number;
  size: Size;
  mode: FlapMode;
  tick?: boolean;
  color: string;
}) {
  const reduce = useReducedMotion();
  const counter = mode === 'counter';
  // `from` : le chiffre qui part (sa moitié haute tombe), `to` : celui qui arrive.
  const [pair, setPair] = useState(() => (counter ? { from: char, to: char } : { from: ' ', to: ' ' }));
  const p = useSharedValue(1);
  const queue = useRef<string[]>([]);
  const running = useRef(false);
  const settled = useRef(reduce || counter ? char : ' ');
  const started = useRef(false);

  const run = () => {
    const next = queue.current.shift();
    if (next === undefined) {
      // Le dernier volet vient de se poser : un petit déclic, comme la palette qui claque sur la butée.
      if (running.current && tick) haptics.select();
      running.current = false;
      return;
    }
    started.current = true;
    running.current = true;
    const last = queue.current.length === 0;
    setPair({ from: settled.current, to: next });
    settled.current = next;
    p.set(0);
    p.set(
      withTiming(1, { duration: last ? FINAL : FAST, easing: last ? EASE_OUT : EASE_IN_OUT }, (done) => {
        if (done) scheduleOnRN(run);
      }),
    );
  };

  useEffect(() => {
    if (reduce) return;
    if (char === settled.current && !running.current) return;
    // Un chiffre (ou une lettre) défile 3 à 5 fois avant le bon à l'apparition, 1 fois quand il change ensuite.
    const first = settled.current === ' ';
    const pool = poolFor(char);
    const steps = counter || !pool ? 0 : first ? 3 + Math.floor(Math.random() * 3) : 1;
    const path: string[] = [];
    let prev = settled.current;
    for (let i = 0; i < steps && pool; i++) {
      prev = randomFrom(pool, prev === ' ' ? char : prev);
      path.push(prev);
    }
    queue.current = [...path, char];
    if (running.current) return;
    // Le premier départ attend son tour dans la cascade ; ensuite, tout de suite.
    const timer = setTimeout(run, first || !started.current ? delay : 0);
    return () => clearTimeout(timer);
    // `run` lit ses refs : il n'a pas besoin d'être une dépendance.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [char, reduce, delay]);

  // La moitié haute de l'ancien chiffre tombe (0 → -90°), puis la moitié basse du nouveau se pose (90° → 0).
  const topFlap = useAnimatedStyle(() => ({
    transform: [{ perspective: PERSPECTIVE }, { rotateX: `${interpolate(p.get(), [0, 0.5], [0, -90], Extrapolation.CLAMP)}deg` }],
    opacity: p.get() < 0.5 ? 1 : 0,
  }));
  const topShade = useAnimatedStyle(() => ({ opacity: interpolate(p.get(), [0, 0.5], [0, 0.45], Extrapolation.CLAMP) }));
  const bottomFlap = useAnimatedStyle(() => ({
    transform: [{ perspective: PERSPECTIVE }, { rotateX: `${interpolate(p.get(), [0.5, 1], [90, 0], Extrapolation.CLAMP)}deg` }],
    opacity: p.get() >= 0.5 ? 1 : 0,
  }));
  const bottomShade = useAnimatedStyle(() => ({ opacity: interpolate(p.get(), [0.5, 1], [0.4, 0], Extrapolation.CLAMP) }));

  // Mouvement réduit : le bon chiffre, tout de suite, sans volet.
  const shown = reduce ? { from: char, to: char } : pair;

  return (
    // L'ombre sur l'enveloppe : sur iOS, une vue qui coupe son contenu (`overflow`) perd son ombre.
    <View
      style={[
        styles.tileShadow,
        size.shadow ? { shadowRadius: size.shadow, shadowOffset: { width: 0, height: size.shadow * 0.7 }, shadowOpacity: 0.45, elevation: 3 } : null,
        { width: size.w, height: size.h, borderRadius: size.r },
      ]}>
      <View style={[styles.tile, { width: size.w, height: size.h, borderRadius: size.r }]}>
      {/* Fixes : en haut le nouveau chiffre (dévoilé par la chute), en bas l'ancien (recouvert à l'arrivée). */}
      <Half char={shown.to} size={size} part="top" color={color} />
      <Half char={shown.from} size={size} part="bottom" color={color} />
      <Animated.View style={[styles.flap, { height: size.h / 2, top: 0, transformOrigin: 'center bottom' }, topFlap]}>
        <Half char={shown.from} size={size} part="top" color={color} />
        <Animated.View style={[StyleSheet.absoluteFill, styles.shade, topShade]} />
      </Animated.View>
      <Animated.View style={[styles.flap, { height: size.h / 2, top: size.h / 2, transformOrigin: 'center top' }, bottomFlap]}>
        <Half char={shown.to} size={size} part="bottom" color={color} />
        <Animated.View style={[StyleSheet.absoluteFill, styles.shade, bottomShade]} />
      </Animated.View>
      {/* La charnière : un trait sombre et un reflet d'un pixel, ce qui fait « mécanique ». L'arête haute accroche la lumière. */}
      <View style={[styles.hinge, { top: size.h / 2 - 1 }]} />
      <View style={[styles.edge, { left: size.r, right: size.r }]} />
      {/* Les ergots de l'axe, de chaque côté de la charnière. */}
      <View style={[styles.pin, { top: size.h / 2 - size.h * 0.03, height: size.h * 0.06, left: 0 }]} />
      <View style={[styles.pin, { top: size.h / 2 - size.h * 0.03, height: size.h * 0.06, right: 0 }]} />
      </View>
      {/* Le liseré par-dessus : posé sur la tuile, il ne rétrécit pas la zone des moitiés (sinon elles se chevauchent
          de 2 px et le chiffre fait une marche à la charnière). */}
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.rim, { borderRadius: size.r }]} />
    </View>
  );
}

/**
 * Une valeur affichée en volets : chiffres et lettres en tuiles, « : » et espaces en séparateurs.
 * `label` est lu par les lecteurs d'écran à la place des tuiles. `delay` : attente avant la première tuile,
 * `stagger` : l'écart entre deux tuiles ; `tick` : un déclic haptique quand chaque tuile se pose ; `color` : l'encre
 * des glyphes (un statut en vert, comme sur un vrai tableau). `size` : une taille prête, ou calculée pour tenir.
 */
export function SplitFlap({
  value,
  label,
  size = 'lg',
  mode = 'board',
  delay = 0,
  stagger = 90,
  tick,
  color = INK,
}: {
  value: string;
  label: string;
  size?: FlapSize | FlapTileSize;
  mode?: FlapMode;
  delay?: number;
  stagger?: number;
  tick?: boolean;
  color?: string;
}) {
  const s = typeof size === 'string' ? FLAP_SIZES[size] : size;
  const dot = Math.round(s.h * 0.08);
  let tileIndex = 0;
  return (
    <View style={[styles.row, { gap: s.gap }]} accessible accessibilityRole="text" accessibilityLabel={label}>
      {[...value].map((ch, i) =>
        ch === ':' ? (
          <View key={`sep-${i}`} style={[styles.colon, { height: s.h, gap: s.h * 0.2 }]}>
            <View style={[styles.dot, { width: dot, height: dot, borderRadius: dot / 2 }]} />
            <View style={[styles.dot, { width: dot, height: dot, borderRadius: dot / 2 }]} />
          </View>
        ) : (
          <FlapTile key={`t-${i}`} char={ch} size={s} delay={delay + stagger * tileIndex++} mode={mode} tick={tick} color={color} />
        ),
      )}
    </View>
  );
}

/** Tuiles : un bleu nuit plus clair que la carte ; la moitié haute accroche la lumière, la basse s'assombrit vers le bas. */
const TOP = ['#3B47AC', '#2B3690'] as const;
const BOTTOM = ['#242E7D', '#18205E'] as const;

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', direction: 'ltr' },
  tileShadow: { shadowColor: '#020515', shadowOpacity: 0.55, shadowRadius: 14, shadowOffset: { width: 0, height: 10 }, elevation: 8 },
  tile: { overflow: 'hidden' },
  rim: { borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)' },
  half: { position: 'absolute', left: 0, right: 0, overflow: 'hidden' },
  halfTop: { top: 0 },
  halfBottom: { bottom: 0 },
  glyph: { position: 'absolute', left: 0, textAlign: 'center', fontFamily: fonts.displayBlack, includeFontPadding: false },
  flap: { position: 'absolute', left: 0, right: 0, overflow: 'hidden', backfaceVisibility: 'hidden' },
  shade: { backgroundColor: '#000' },
  hinge: { position: 'absolute', left: 0, right: 0, height: 1.5, backgroundColor: 'rgba(6,10,40,0.55)', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: 'rgba(255,255,255,0.08)' },
  edge: { position: 'absolute', top: 0, height: 1, backgroundColor: 'rgba(255,255,255,0.32)' },
  pin: { position: 'absolute', width: 2, borderRadius: 1, backgroundColor: 'rgba(6,10,40,0.6)' },
  colon: { width: 12, alignItems: 'center', justifyContent: 'center' },
  dot: { backgroundColor: 'rgba(255,255,255,0.88)' },
});
