import { Canvas, Fill, Shader, Skia } from '@shopify/react-native-skia';
import { useIsFocused } from 'expo-router';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useDerivedValue, useFrameCallback, useReducedMotion, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';

import { EASE_IN_OUT } from '@/theme/motion';
import { motion } from '@/theme/tokens';

/**
 * L'orbe de Dalili : une goutte de verre qui contient l'horizon. Sa forme dit son état réel, jamais autre chose :
 * `rest` disponible · `listen` tu écris (elle se tend à chaque frappe) · `think` elle cherche (la matière tourne) ·
 * `answer` les mots arrivent (elle s'éclaire) · `success` réponse prête · `error` la lumière se couche.
 */
export type OrbState = 'rest' | 'listen' | 'think' | 'answer' | 'success' | 'error';

const ORB = `
uniform float2 res;
uniform float t;
uniform float swirl;
uniform float think;
uniform float glow;
uniform float bump;
uniform float error;
uniform float dark;

float3 inside(float2 q, float k) {
  // L'horizon pris dans la goutte, renversé et courbé par le verre ; en réflexion, il s'enroule.
  float r = length(q);
  float a = swirl * (1.0 - r * 0.55);
  float2 w = float2(q.x * cos(a) - q.y * sin(a), q.x * sin(a) + q.y * cos(a));
  w += (0.05 + 0.10 * think) * float2(sin(w.y * 4.0 + t * 0.9), cos(w.x * 3.6 - t * 0.7));
  float h = w.y - 0.10 + 0.34 * w.x * w.x + k;
  float3 sky = mix(float3(0.03, 0.30, 0.97), float3(0.02, 0.09, 0.52), smoothstep(0.0, 1.0, -h));
  float3 sea = mix(float3(0.10, 0.48, 1.0), float3(0.01, 0.05, 0.30), smoothstep(0.0, 0.85, h));
  float3 col = mix(sky, sea, smoothstep(-0.02, 0.02, h));
  float near = exp(-(w.x - 0.18) * (w.x - 0.18) * 5.0);
  float3 air = mix(float3(0.56, 0.82, 1.0), float3(1.0, 0.72, 0.45), error);
  float3 warm = mix(float3(1.0, 0.74, 0.56), float3(1.0, 0.45, 0.30), error);
  col = mix(col, air, exp(-abs(h) * (9.0 - 4.0 * glow)) * (0.30 + 0.70 * near));
  col = mix(col, warm, exp(-(h * h * 70.0 + (w.x - 0.18) * (w.x - 0.18) * 16.0)) * 0.95);
  return col * (1.0 - 0.30 * error);
}

half4 main(float2 p) {
  float S = min(res.x, res.y);
  float2 q = (p - res * 0.5) / (S * 0.39);
  float ang = atan(q.y, q.x);
  float amp = 0.012 + 0.030 * think + 0.030 * bump;
  float R = 1.0 + amp * sin(3.0 * ang + t * 1.6) + amp * 0.7 * sin(2.0 * ang - t * 1.1) + 0.03 * bump;
  float r = length(q) / R;
  float px = 1.0 / (S * 0.39);
  float3 halo = mix(float3(0.10, 0.45, 1.0), float3(1.0, 0.55, 0.30), error);
  float o = max(r - 1.0, 0.0);
  float ha = exp(-o * 7.5) * (0.20 + 0.45 * glow) * (1.0 - smoothstep(1.12, 1.28, r));
  float3 col = halo * ha;
  float al = ha * mix(0.75, 1.0, dark);
  if (r < 1.0 + px) {
    float2 n = q / R;
    float z = sqrt(max(1.0 - min(r * r, 1.0), 0.0));
    float2 ref = n * (0.62 + 0.38 * z) * (1.0 + 0.5 * pow(r, 6.0));
    float dsp = 0.035 * r * r;
    float3 b = float3(inside(ref, -dsp).r, inside(ref, 0.0).g, inside(ref, dsp).b);
    float f = pow(1.0 - z, 2.6);
    b = mix(b, float3(0.80, 0.93, 1.0), f * 0.72);
    b *= 0.86 + 0.22 * z + 0.25 * glow;
    float2 hl = n - float2(-0.40, -0.52);
    b += exp(-dot(hl * float2(1.0, 1.7), hl * float2(1.0, 1.7)) * 17.0) * 0.85;
    float2 h2 = n - float2(0.46, 0.60);
    b += float3(0.6, 0.85, 1.0) * exp(-dot(h2, h2) * 15.0) * 0.34;
    float e = smoothstep(1.0 + px, 1.0 - px, r);
    col = mix(col, clamp(b, 0.0, 1.0), e);
    al = mix(al, 1.0, e);
  }
  return half4(half3(min(col, float3(al))), al);
}`;
const orbEffect = Skia.RuntimeEffect.Make(ORB);

type Props = { size?: number; state?: OrbState; /** S'incrémente à chaque frappe ou paquet reçu : une impulsion. */ signal?: number; surface?: 'dark' | 'light'; /** Image fixe (barre d'onglets, listes) : aucun calcul après le premier dessin. */ still?: boolean };

export function DaliliOrb({ size = 132, state = 'rest', signal = 0, surface = 'dark', still }: Props) {
  const reduce = useReducedMotion();
  const focused = useIsFocused();
  const t = useSharedValue(0);
  const swirl = useSharedValue(0);
  const think = useSharedValue(0);
  const glow = useSharedValue(0);
  const bump = useSharedValue(0);
  const error = useSharedValue(0);

  const frame = useFrameCallback((f) => {
    const dt = Math.min(50, f.timeSincePreviousFrame ?? 16) / 1000;
    t.set(t.get() + dt);
    // La vitesse suit l'état : jamais de saut quand la réflexion commence ou s'arrête.
    swirl.set(swirl.get() + dt * (0.12 + 2.6 * think.get()));
  }, false);
  useEffect(() => {
    const update = (s: string | null | undefined) => frame.setActive(!still && !reduce && focused && s === 'active');
    update(AppState.currentState);
    const sub = AppState.addEventListener('change', update);
    return () => sub.remove();
  }, [frame, still, reduce, focused]);

  useEffect(() => {
    const slow = { duration: motion.slow, easing: EASE_IN_OUT };
    think.set(withTiming(state === 'think' ? 1 : 0, slow));
    glow.set(withTiming(state === 'answer' ? 1 : state === 'think' ? 0.5 : state === 'listen' ? 0.35 : state === 'success' ? 0.6 : 0.15, slow));
    error.set(withTiming(state === 'error' ? 1 : 0, slow));
    if (state === 'success' && !reduce) bump.set(withSequence(withTiming(1, { duration: 140 }), withSpring(0, motion.springBouncy)));
  }, [state, reduce, think, glow, error, bump]);
  useEffect(() => {
    if (signal && !reduce) bump.set(withSequence(withTiming(0.6, { duration: 60 }), withSpring(0, motion.springSoft)));
  }, [signal, reduce, bump]);

  const uniforms = useDerivedValue(() => ({
    res: [size, size],
    t: t.get(),
    swirl: swirl.get(),
    think: think.get(),
    glow: glow.get(),
    bump: bump.get(),
    error: error.get(),
    dark: surface === 'dark' ? 1 : 0,
  }));
  if (!orbEffect) return null;
  return (
    <Canvas style={{ width: size, height: size }} accessibilityRole="image" accessibilityLabel="Dalili">
      <Fill>
        <Shader source={orbEffect} uniforms={uniforms} />
      </Fill>
    </Canvas>
  );
}
