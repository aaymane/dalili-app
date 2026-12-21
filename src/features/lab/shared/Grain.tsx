import { Canvas, Fill, Shader, Skia } from '@shopify/react-native-skia';
import { StyleSheet, View } from 'react-native';

/**
 * Grain de matière (pellicule pour A, papier pour C) : un shader statique, dessiné une seule fois par la carte
 * graphique. Aucune boucle, aucun coût par image. `scale` grossit le grain (papier : fibres plus larges).
 */
const GRAIN = Skia.RuntimeEffect.Make(`
uniform float4 tint;
uniform float amount;
uniform float scale;
float hash(float2 p) { float3 q = fract(float3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vnoise(float2 p) {
  float2 i = floor(p); float2 f = fract(p); float2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + float2(1, 0)), u.x), mix(hash(i + float2(0, 1)), hash(i + float2(1, 1)), u.x), u.y);
}
half4 main(float2 xy) {
  float fine = hash(floor(xy));
  float fiber = vnoise(xy / scale) * 0.6 + vnoise(xy / (scale * 7.0)) * 0.4;
  float n = mix(fine, fiber, step(1.5, scale));
  float a = amount * (n - 0.35);
  return half4(tint.rgb * max(a, 0.0), max(a, 0.0));
}`);

type Props = { color?: [number, number, number]; amount?: number; scale?: number };

export function Grain({ color = [1, 1, 1], amount = 0.06, scale = 1 }: Props) {
  if (!GRAIN) return null;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Canvas style={StyleSheet.absoluteFill}>
        <Fill>
          <Shader source={GRAIN} uniforms={{ tint: [...color, 1], amount, scale }} />
        </Fill>
      </Canvas>
    </View>
  );
}
