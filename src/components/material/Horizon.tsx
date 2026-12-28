import { Canvas, Fill, Shader, Skia } from '@shopify/react-native-skia';
import { LinearGradient } from 'expo-linear-gradient';
import { useMemo } from 'react';
import { StyleSheet, useWindowDimensions } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion } from 'react-native-reanimated';

import { useScrollY } from '@/components/motion/scroll';
import { useScheme } from '@/theme/scheme';
import { mix } from '@/lib/color';
import { aurora, skies, type Sky } from '@/theme/tokens';

import { rgb } from './color';
import { useDawn } from './dawn';

/**
 * L'horizon : la courbure de la Terre au lever du jour. `limb` = hauteur du bord lumineux (px), `sun` = place du
 * soleil sur ce bord (0 → 1). Un bruit d'un demi-niveau évite les bandes dans les dégradés.
 */
export const HORIZON = `
uniform float2 res;
uniform float limb;
uniform float curve;
uniform float sun;
uniform float power;
uniform float3 top;
uniform float3 mid;
uniform float3 base;
uniform float3 air;
uniform float3 warm;

float hash(float2 p) {
  float3 q = fract(float3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

half4 main(float2 p) {
  float2 uv = p / res;
  float3 sky = mix(top, mid, smoothstep(0.0, 1.0, p.y / max(limb, 1.0)));
  float R = res.x * curve;
  float2 c = float2(res.x * 0.5, limb + R);
  float d = length(p - c) - R;
  float sx = res.x * mix(0.14, 0.86, sun);
  float2 s = float2(sx, c.y - sqrt(max(R * R - (sx - c.x) * (sx - c.x), 0.0)));
  float2 q = (p - s) / res.x;
  float near = exp(-q.x * q.x * 6.0);
  float up = max(d, 0.0) / res.x;
  float atm = exp(-up * (13.0 - 7.0 * near)) * (0.28 + 0.72 * near);
  float3 col = mix(sky, air, atm * power);
  col = mix(col, warm, exp(-dot(q, q) * 34.0) * 0.8 * power);
  float down = max(-d, 0.0) / res.x;
  float3 ground = mix(base, air, exp(-down * 9.0) * (0.10 + 0.30 * near) * power);
  col = mix(col, ground, smoothstep(0.8, -0.8, d));
  float crest = exp(-abs(d) / 1.1) * (0.12 + 0.88 * near) * power;
  col = mix(col, mix(float3(1.0), warm, 0.25), crest * 0.85);
  col = mix(col, base, smoothstep(0.66, 1.0, uv.y));
  col += (hash(p) - 0.5) / 160.0;
  return half4(half3(col), 1.0);
}`;
export const horizonEffect = Skia.RuntimeEffect.Make(HORIZON);

export const HORIZON_HEIGHT = 460;

/**
 * Le haut de chaque écran : ciel, bord lumineux, puis la couleur de fond. Dessiné une seule fois (aucune boucle) ;
 * au défilement, la couche entière glisse plus lentement que le contenu, et s'étire quand on tire vers le bas.
 */
export function Horizon({ sky, base, dawn: given }: { sky: Sky; base: string; /** Une autre avancée que celle du parcours (questions du début). */ dawn?: number }) {
  const { width } = useWindowDimensions();
  const scheme = useScheme();
  const dark = scheme === 'dark';
  const shared = useDawn((s) => s.dawn);
  const dawn = given ?? shared;
  const { from, to } = skies[scheme][sky];
  const high = mix(from[0], to[0], dawn);
  const low = mix(from[1], to[1], dawn);
  const reduce = useReducedMotion();
  const scrollY = useScrollY();
  const uniforms = useMemo(
    () => ({
      res: [width, HORIZON_HEIGHT],
      limb: 134 - dawn * 12,
      curve: 1.7,
      sun: dawn,
      power: dark ? 0.62 + dawn * 0.3 : 0.7 + dawn * 0.3,
      top: rgb(high),
      mid: rgb(low),
      base: rgb(base),
      air: rgb(dark ? '#2E6BE8' : aurora.ice),
      warm: rgb(dark ? '#D98A62' : aurora.dawnSoft),
    }),
    [width, dark, dawn, high, low, base],
  );
  const follow = useAnimatedStyle(() => {
    const y = scrollY?.get() ?? 0;
    if (reduce) return { transform: [{ translateY: -Math.max(0, y) }, { scale: 1 }] };
    return { transform: [{ translateY: y > 0 ? -y * 0.55 : 0 }, { scale: y < 0 ? 1 - y / 420 : 1 }] };
  });
  if (!horizonEffect) return null;
  return (
    <Animated.View pointerEvents="none" style={[styles.layer, follow]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {/* Même ciel en dégradé dessous : rien ne clignote avant la première image du shader. */}
      <LinearGradient colors={[high, low, base]} locations={[0, 0.5, 1]} style={StyleSheet.absoluteFill} />
      <Canvas style={StyleSheet.absoluteFill}>
        <Fill>
          <Shader source={horizonEffect} uniforms={uniforms} />
        </Fill>
      </Canvas>
    </Animated.View>
  );
}

/** Le ciel de nuit plein écran des moments de marque : même horizon, bas sur l'écran, sous les étoiles. */
export function NightHorizon({ dawn = 0.7, at = 0.74 }: { dawn?: number; at?: number }) {
  const { width, height } = useWindowDimensions();
  const uniforms = useMemo(
    () => ({ res: [width, height], limb: height * at, curve: 1.35, sun: dawn, power: 0.95, top: rgb(aurora.abyss), mid: rgb('#081A5E'), base: rgb('#030614'), air: rgb('#3F86FF'), warm: rgb(aurora.dawn) }),
    [width, height, dawn, at],
  );
  if (!horizonEffect) return null;
  return (
    <Canvas style={StyleSheet.absoluteFill}>
      <Fill>
        <Shader source={horizonEffect} uniforms={uniforms} />
      </Fill>
    </Canvas>
  );
}

const styles = StyleSheet.create({ layer: { position: 'absolute', left: 0, right: 0, top: 0, height: HORIZON_HEIGHT, transformOrigin: 'top' } });
