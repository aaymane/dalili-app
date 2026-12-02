import { Canvas, Fill, Shader, Skia } from '@shopify/react-native-skia';
import { useEffect, useEffectEvent, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withTiming } from 'react-native-reanimated';

import { Text } from '@/components/ui/Text';
import { useIsRTL } from '@/i18n';
import { haptics } from '@/lib/haptics';
import { EASE_OUT } from '@/theme/motion';
import { fonts } from '@/theme/tokens';

/**
 * L'encre usée d'un tampon : des grains de papier posés sur l'encre, plus serrés par plaques, comme un tampon
 * pressé un peu de travers. Le grain prend la couleur du fond : uni (c0 = c1 = c2) ou le dégradé du dos de la
 * carte, que `offset` (position du calque) et `span` (taille de la carte) replacent au bon endroit. En points.
 */
const WEAR = `
uniform float2 offset;
uniform float2 span;
uniform half4 c0;
uniform half4 c1;
uniform half4 c2;
uniform float seed;
uniform float density;

float hash(float2 p) {
  float3 q = fract(float3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

float vnoise(float2 p) {
  float2 i = floor(p);
  float2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash(i);
  float b = hash(i + float2(1.0, 0.0));
  float c = hash(i + float2(0.0, 1.0));
  float d = hash(i + float2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

half4 main(float2 xy) {
  float grain = hash(floor(xy * 1.1) + seed * 17.0);
  float worn = smoothstep(0.45, 0.9, vnoise(xy * 0.09 + seed));
  float a = step(1.0 - density * (0.18 + 0.9 * worn), grain);
  float2 g = xy + offset;
  float t = clamp(dot(g, span) / max(dot(span, span), 1.0), 0.0, 1.0);
  half4 col = t < 0.5 ? mix(c0, c1, half(t * 2.0)) : mix(c1, c2, half(t * 2.0 - 1.0));
  return col * half(a);
}`;
const wearEffect = Skia.RuntimeEffect.Make(WEAR);

export type Wear = {
  /** La couleur du fond, ou ses trois couleurs de dégradé (de haut à gauche à bas à droite). */
  paper: string | readonly [string, string, string];
  seed?: number;
  density?: number;
  offset?: [number, number];
  span?: [number, number];
};

/** Le calque d'usure, posé par-dessus un ou plusieurs tampons (un seul pour toute la page du passeport). */
export function WearLayer({ paper, seed = 1, density = 0.45, offset = [0, 0], span = [1, 1] }: Wear) {
  const [ox, oy] = offset;
  const [sx, sy] = span;
  const uniforms = useMemo(() => {
    const [p0, p1, p2] = typeof paper === 'string' ? [paper, paper, paper] : paper;
    const rgba = (x: string) => Array.from(Skia.Color(x));
    return { offset: [ox, oy], span: [sx, sy], c0: rgba(p0), c1: rgba(p1), c2: rgba(p2), seed, density };
  }, [paper, seed, density, ox, oy, sx, sy]);
  if (!wearEffect) return null;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Canvas style={StyleSheet.absoluteFill}>
        <Fill>
          <Shader source={wearEffect} uniforms={uniforms} />
        </Fill>
      </Canvas>
    </View>
  );
}

const SIZES = {
  lg: { label: 30, line: 10.5, track: 5, lineTrack: 1.4, outer: 3.5, inner: 1.2, gap: 2, padX: 18, padY: 6, radius: 12, round: 0 },
  md: { label: 17, line: 7.5, track: 3, lineTrack: 1, outer: 2.4, inner: 0.9, gap: 1, padX: 10, padY: 3, radius: 8, round: 64 },
  sm: { label: 10, line: 6.5, track: 1.2, lineTrack: 0.5, outer: 1.6, inner: 0.7, gap: 1, padX: 6, padY: 2, radius: 6, round: 58 },
};

export type InkStampProps = {
  label: string;
  /** La ligne du bas : « 2 DÉC · ALGER ». */
  line?: string;
  ink: string;
  size?: keyof typeof SIZES;
  /** Tampon rond (le passeport en mélange quelques-uns), sinon rectangle à double filet. */
  round?: boolean;
  wear?: Wear;
};

/**
 * Un tampon de douane : double filet, le mot en Montserrat Black espacé, la date et la ville dessous.
 * Le vocabulaire du voyage (DIRECTION.md §2) : un tampon « fait », pas un trophée.
 */
export function InkStamp({ label, line, ink, size = 'md', round = false, wear }: InkStampProps) {
  const rtl = useIsRTL();
  const s = SIZES[size];
  // L'arabe s'écrit lié : pas d'espacement, et un peu de hauteur pour les signes au-dessus des lettres.
  const lh = rtl ? 1.45 : 1.15;
  return (
    <View>
      <View style={[{ borderWidth: s.outer, borderColor: ink, borderRadius: round ? 999 : s.radius, padding: s.outer * 0.9 }, round && { width: s.round, height: s.round }]}>
        <View
          style={[
            { borderWidth: s.inner, borderColor: ink, borderRadius: round ? 999 : Math.max(2, s.radius - s.outer * 1.6), alignItems: 'center', gap: s.gap },
            round ? { flex: 1, justifyContent: 'center', paddingHorizontal: 4 } : { paddingHorizontal: s.padX, paddingVertical: s.padY },
          ]}>
          <Text
            // Un mot seul ne se coupe jamais (« BOURS / ES ») : il rétrécit ; deux mots peuvent passer sur deux lignes.
            numberOfLines={round && label.includes(' ') ? 2 : 1}
            adjustsFontSizeToFit
            minimumFontScale={0.55}
            style={{ fontFamily: fonts.displayBlack, fontSize: round ? s.label * 0.9 : s.label, lineHeight: (round ? s.label * 0.9 : s.label) * lh, letterSpacing: rtl ? 0 : s.track, color: ink, textAlign: 'center' }}>
            {label}
          </Text>
          {line ? (
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.7}
              style={{ fontFamily: fonts.displayBold, fontSize: s.line, lineHeight: s.line * 1.35, letterSpacing: rtl ? 0 : s.lineTrack, color: ink, textAlign: 'center' }}>
              {line}
            </Text>
          ) : null}
        </View>
      </View>
      {wear ? <WearLayer {...wear} /> : null}
    </View>
  );
}

/** Le temps de la chute : assez court pour sembler un geste, assez long pour qu'on voie le tampon descendre. */
const FALL = 190;

type BurstProps = InkStampProps & {
  /** Inclinaison finale, en degrés. */
  rotate?: number;
  /** Combien de temps il reste posé avant de s'effacer (absent : il reste). */
  hold?: number;
  onDone?: () => void;
};

/**
 * Le coup de tampon. Il tombe d'au-dessus (plus grand, plus penché) en accélérant comme une main qui appuie,
 * touche le papier — impact haptique franc —, s'écrase à peine, puis l'encre déborde en un anneau qui s'efface
 * et le tampon s'étale d'un rien. Le doigt vient de toucher l'écran : le mouvement répond à ce geste.
 * Mouvement réduit : il apparaît en fondu, sans chute, avec le même impact.
 */
export function StampBurst({ rotate = -8, hold, onDone, ...stamp }: BurstProps) {
  const reduce = useReducedMotion();
  const fall = useSharedValue(reduce ? 1 : 0);
  const fade = useSharedValue(reduce ? 0 : 1);
  const squash = useSharedValue(1);
  const ring = useSharedValue(0);
  const out = useSharedValue(0);
  const finish = useEffectEvent(() => onDone?.());

  useEffect(() => {
    const landing = reduce ? 0 : FALL;
    if (reduce) fade.set(withTiming(1, { duration: 160 }));
    else {
      fall.set(withTiming(1, { duration: FALL, easing: Easing.in(Easing.quad) }));
      squash.set(withDelay(FALL, withSequence(withTiming(0.955, { duration: 55, easing: Easing.out(Easing.quad) }), withTiming(1.012, { duration: 420, easing: EASE_OUT }))));
      ring.set(withDelay(FALL, withTiming(1, { duration: 480, easing: EASE_OUT })));
    }
    const contact = setTimeout(() => haptics.press(), landing);
    if (hold == null) return () => clearTimeout(contact);
    out.set(withDelay(landing + hold, withTiming(1, { duration: 280, easing: EASE_OUT })));
    const end = setTimeout(finish, landing + hold + 300);
    return () => {
      clearTimeout(contact);
      clearTimeout(end);
    };
  }, [reduce, hold, fall, fade, squash, ring, out]);

  const body = useAnimatedStyle(() => {
    const f = fall.get();
    return {
      opacity: Math.min(1, f * 2.5) * fade.get() * (1 - out.get()) * 0.94,
      transform: [{ rotate: `${rotate - (1 - f) * 6}deg` }, { scale: (1 + (1 - f) * 0.85) * squash.get() }],
    };
  });
  const spill = useAnimatedStyle(() => ({
    opacity: ring.get() > 0 ? 0.32 * (1 - ring.get()) : 0,
    transform: [{ scale: 1 + ring.get() * 0.14 }],
  }));

  return (
    <Animated.View style={body} pointerEvents="none">
      <InkStamp {...stamp} />
      <Animated.View style={[StyleSheet.absoluteFill, { borderWidth: 2, borderColor: stamp.ink, borderRadius: stamp.round ? 999 : SIZES[stamp.size ?? 'md'].radius }, spill]} />
    </Animated.View>
  );
}
