import { Canvas, Fill, Shader, Skia } from '@shopify/react-native-skia';
import { useIsFocused } from 'expo-router';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useDerivedValue, useFrameCallback, useReducedMotion, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';

import { EASE_IN_OUT } from '@/theme/motion';
import { motion } from '@/theme/tokens';

/**
 * L'orbe de Dalili : une bulle de verre où court un ruban de lumière, avec un regard. Ce regard dit son état réel,
 * jamais autre chose : `rest` disponible (il se promène, cligne) · `listen` tu écris (il regarde ta phrase) ·
 * `think` elle cherche (il lève les yeux, le ruban accélère) · `answer` les mots arrivent (elle s'éclaire) ·
 * `success` réponse prête (il sourit) · `error` la lumière se couche.
 */
export type OrbState = 'rest' | 'listen' | 'think' | 'answer' | 'success' | 'error';

const ORB = `
uniform float2 res;
uniform float t;
uniform float swirl;
uniform float think;
uniform float listen;
uniform float happy;
uniform float glow;
uniform float bump;
uniform float error;
uniform float dark;

float gauss(float2 d, float k) { return exp(-dot(d, d) * k); }

half4 main(float2 p) {
  float S = min(res.x, res.y);
  float2 q = (p - res * 0.5) / (S * 0.39);
  float a = atan(q.y, q.x);
  float amp = 0.006 + 0.020 * think + 0.026 * bump;
  float R = 1.0 + amp * sin(3.0 * a + t * 1.6) + amp * 0.7 * sin(2.0 * a - t * 1.1) + 0.03 * bump;
  float r = length(q) / R;
  float px = 1.0 / (S * 0.39);
  float3 blue = mix(float3(0.04, 0.30, 1.0), float3(1.0, 0.42, 0.20), error);
  float3 ice = mix(float3(0.62, 0.86, 1.0), float3(1.0, 0.80, 0.60), error);
  float2 key = float2(-0.66, -0.66);

  // Autour : la lueur bleue, plus forte là où la lumière accroche.
  float o = max(r - 1.0, 0.0);
  float fade = 1.0 - smoothstep(1.10, 1.28, r);
  float halo = (exp(-o * 9.0) * (0.34 + 0.40 * glow) + gauss(q - key * 1.12, 9.0) * 0.55) * fade;
  float3 col = mix(blue, ice, gauss(q - key * 1.12, 14.0) * 0.6) * halo;
  float al = clamp(halo, 0.0, 1.0) * mix(0.70, 1.0, dark);

  if (r < 1.0 + px) {
    float2 n = q / R;
    float2 d = n / max(length(n), 0.001);
    float side = 0.5 + 0.5 * dot(d, normalize(float2(-0.5, -0.8)));
    float under = 0.5 + 0.5 * dot(d, normalize(float2(0.6, 0.75)));
    // Le verre : sombre au cœur, la couleur s'accumule dans l'épaisseur du bord.
    float3 b = mix(float3(0.006, 0.014, 0.055), float3(0.010, 0.045, 0.190), smoothstep(0.2, 1.0, r));
    b += blue * pow(r, 4.0) * (0.10 + 0.85 * pow(side, 1.6) + 0.55 * pow(under, 2.0));
    b += blue * gauss(n - float2(0.42, 0.52), 5.0) * (0.35 + 0.35 * glow);
    // Le ruban de lumière, trois fils qui se croisent près du bord.
    for (int i = 0; i < 3; i++) {
      float k = float(i);
      float ph = k * 2.1 + swirl * (0.7 + 0.22 * k);
      float path = 0.80 - 0.05 * k + 0.085 * sin(a * 2.0 + ph) + 0.045 * sin(a * 3.0 - ph * 1.3);
      float body = pow(0.5 + 0.5 * sin(a - ph * 0.8), 2.0);
      float dist = r - path;
      float thread = exp(-dist * dist * mix(9000.0, 900.0, body));
      float veil = exp(-max(dist, 0.0) * 13.0) * smoothstep(-0.02, 0.02, dist) * body;
      b += (mix(blue, ice, 0.75) * thread * (0.35 + 0.65 * body) + blue * veil * 0.55) * (0.75 + 0.55 * glow);
    }
    // Reflets : la fenêtre en haut à gauche, sa réponse en bas, et la tranche du verre.
    b += ice * gauss((n - key * 0.98) * float2(1.0, 1.15), 17.0) * 1.05;
    b += ice * gauss((n - float2(0.50, 0.68)) * float2(0.8, 1.5), 22.0) * 0.55;
    b += ice * exp(-abs(r - 0.975) * 60.0) * (0.05 + 0.80 * pow(side, 3.0) + 0.45 * pow(under, 4.0));

    // Le regard.
    float2 roam = float2(0.34 * sin(t * 0.53), 0.20 * sin(t * 0.37 + 1.0));
    float2 gaze = mix(mix(roam, float2(0.0, 0.85), listen), float2(0.55 * sin(t * 1.5), -0.75), think);
    float c1 = mod(t, 4.3); float c2 = mod(t + 1.7, 7.1);
    float shut = max(smoothstep(0.0, 0.06, c1) * (1.0 - smoothstep(0.09, 0.19, c1)), smoothstep(0.0, 0.06, c2) * (1.0 - smoothstep(0.09, 0.19, c2)));
    float open = max(1.0 - shut, 0.08) * (1.0 - 0.55 * error) * (1.0 + 0.12 * listen);
    float2 e = n + float2(0.0, 0.07) - gaze * 0.15;
    e.x = abs(e.x) - 0.175;
    float w = 0.046;
    float h = max(0.135 * open - w, 0.0);
    float line = length(float2(e.x, e.y - clamp(e.y, -h, h))) - w * (0.55 + 0.45 * min(open, 1.0));
    float smile = length(float2(max(abs(e.x) - 0.075, 0.0), e.y + 0.035 - 8.0 * min(e.x * e.x, 0.0064))) - w * 0.72;
    float eye = mix(line, smile, happy);
    b += blue * exp(-max(eye, 0.0) * 14.0) * 0.55;
    b = mix(b, float3(0.96, 0.985, 1.0), smoothstep(px, -px, eye));

    float edge = smoothstep(1.0 + px, 1.0 - px, r);
    col = mix(col, clamp(b, 0.0, 1.0), edge);
    al = mix(al, 1.0, edge);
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
  const listen = useSharedValue(0);
  const happy = useSharedValue(0);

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
    listen.set(withTiming(state === 'listen' ? 1 : 0, slow));
    // Le sourire passe, puis il reprend sa place.
    happy.set(state === 'success' ? withSequence(withTiming(1, { duration: 200 }), withDelay(2200, withTiming(0, slow))) : withTiming(0, { duration: 200 }));
    if (state === 'success' && !reduce) bump.set(withSequence(withTiming(1, { duration: 140 }), withSpring(0, motion.springBouncy)));
  }, [state, reduce, think, glow, error, bump, listen, happy]);
  useEffect(() => {
    if (signal && !reduce) bump.set(withSequence(withTiming(0.6, { duration: 60 }), withSpring(0, motion.springSoft)));
  }, [signal, reduce, bump]);

  const uniforms = useDerivedValue(() => ({
    res: [size, size],
    t: t.get(),
    swirl: swirl.get(),
    think: think.get(),
    listen: listen.get(),
    happy: happy.get(),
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
