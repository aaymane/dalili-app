import { Canvas, Fill, Shader, Skia } from '@shopify/react-native-skia';
import { useEffect } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useDerivedValue, useFrameCallback, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

import { EASE_IN_OUT } from '@/theme/motion';
import { aurora, motion } from '@/theme/tokens';

/**
 * La nuit de Dalili IA : presque noire, éclairée par l'orbe, et une lumière bleue qui monte du bas vers ta question.
 * Pendant qu'elle cherche, une onde traverse l'écran juste au-dessus du champ ; elle ne bouge qu'à ce moment-là.
 */
const SKY = `
uniform float2 res;
uniform float t;
uniform float busy;
uniform float home;
uniform float orbY;
uniform float waveY;

float hash(float2 p) {
  float3 q = fract(float3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
half4 main(float2 p) {
  float2 uv = p / res;
  float3 col = mix(float3(0.010, 0.020, 0.062), float3(0.008, 0.012, 0.036), smoothstep(0.0, 0.5, uv.y));
  // La lumière de l'orbe sur la nuit.
  float2 g = (p - float2(res.x * 0.5, orbY)) / res.x;
  col += float3(0.02, 0.15, 0.62) * (exp(-dot(g, g) * 9.0) * 0.62 + exp(-dot(g - float2(0.32, -0.06), g - float2(0.32, -0.06)) * 7.0) * 0.30) * mix(0.35, 1.0, home);
  // L'aube électrique qui monte du bas, bombée comme un horizon.
  float bow = 0.05 * (1.0 - 4.0 * (uv.x - 0.5) * (uv.x - 0.5));
  float h = smoothstep(mix(0.70, 0.54, home) - bow, 1.02, uv.y);
  col = mix(col, float3(0.035, 0.190, 0.780), pow(h, 1.15) * 0.95);
  col = mix(col, float3(0.360, 0.620, 1.000), pow(h, 3.4) * 0.85);
  // L'onde : trois fils qui respirent ensemble.
  float x = uv.x * 6.2831;
  float win = sin(uv.x * 3.14159);
  for (int i = 0; i < 3; i++) {
    float k = float(i);
    float y = waveY + win * busy * 14.0 * (sin(x * (1.1 + 0.25 * k) + t * (2.2 + 0.5 * k)) * 0.7 + sin(x * 2.3 - t * 1.7 + k) * 0.35);
    float d = abs(p.y - y);
    col += mix(float3(0.10, 0.42, 1.0), float3(0.72, 0.90, 1.0), exp(-k)) * (exp(-d * 0.75) * 0.8 + exp(-d * 0.10) * 0.16) * win * win * busy;
  }
  col += (hash(p) - 0.5) / 180.0;
  return half4(half3(clamp(col, 0.0, 1.0)), 1.0);
}`;
const skyEffect = Skia.RuntimeEffect.Make(SKY);

export function AiSky({ busy, home, orbY, waveY }: { busy: boolean; /** Vrai avant la première question. */ home: boolean; orbY: number; waveY: number }) {
  const { width, height } = useWindowDimensions();
  const reduce = useReducedMotion();
  const t = useSharedValue(0);
  const wave = useSharedValue(0);
  const open = useSharedValue(home ? 1 : 0);
  const frame = useFrameCallback((f) => t.set(t.get() + Math.min(50, f.timeSincePreviousFrame ?? 16) / 1000), false);
  useEffect(() => {
    wave.set(withTiming(busy ? 1 : 0, { duration: motion.slow, easing: EASE_IN_OUT }));
    if (reduce) return;
    if (busy) return frame.setActive(true);
    // L'onde retombe avant de s'arrêter.
    const id = setTimeout(() => frame.setActive(false), motion.slow);
    return () => clearTimeout(id);
  }, [busy, reduce, frame, wave]);
  useEffect(() => {
    open.set(withTiming(home ? 1 : 0, { duration: 700, easing: EASE_IN_OUT }));
  }, [home, open]);
  const uniforms = useDerivedValue(() => ({ res: [width, height], t: t.get(), busy: wave.get(), home: open.get(), orbY, waveY }));
  if (!skyEffect) return <View style={[StyleSheet.absoluteFill, { backgroundColor: aurora.abyss }]} />;
  return (
    <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
      <Fill>
        <Shader source={skyEffect} uniforms={uniforms} />
      </Fill>
    </Canvas>
  );
}
