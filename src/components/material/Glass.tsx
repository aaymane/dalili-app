import { Canvas, Fill, Shader, Skia } from '@shopify/react-native-skia';
import { BlurView } from 'expo-blur';
import { useState, type ReactNode } from 'react';
import { Platform, StyleSheet, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';
import { useDerivedValue, useSharedValue, type SharedValue } from 'react-native-reanimated';

import { useReduceTransparency } from '@/lib/useReduceTransparency';
import { makeStyles, useTheme } from '@/theme/scheme';
import { aurora, materials, radius as radii, type Material } from '@/theme/tokens';

import { rgb } from './color';

/**
 * Le verre de Dalili. Un bord biseauté calculé depuis la distance au contour : la lumière accroche le côté qui la
 * regarde, ressort en face (réfraction), et se sépare à peine en couleurs dans l'épaisseur. `light` = où est la
 * lumière (0 → 1 sur chaque axe). `night` = part de la nuit et de son horizon pris dans la matière (`aurora`).
 */
const GLASS = `
uniform float2 res;
uniform float radius;
uniform float2 light;
uniform float rim;
uniform float bevel;
uniform float spread;
uniform float night;
uniform float day;
uniform float dawn;
uniform float level;
uniform float touch;
uniform float3 deep;
uniform float3 blue;
uniform float3 air;
uniform float3 warm;

float sd(float2 p, float r) {
  float2 b = res * 0.5;
  float2 q = abs(p - b) - b + r;
  return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
}
float hash(float2 p) {
  float3 q = fract(float3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

half4 main(float2 p) {
  float d = sd(p, radius);
  if (d > 0.5) return half4(0.0);
  float e = 1.0;
  float2 n = normalize(float2(sd(p + float2(e, 0.0), radius) - sd(p - float2(e, 0.0), radius), sd(p + float2(0.0, e), radius) - sd(p - float2(0.0, e), radius)) + 1e-5);
  float2 l = normalize(light - 0.5 + 1e-4);
  float face = dot(n, l);
  float lit = pow(max(face, 0.0), 2.0);
  float back = pow(max(-face, 0.0), 3.0);
  float t = -d;

  float3 col = float3(0.0);
  float a = 0.0;
  if (day > 0.0) {
    // Le verre électrique : un bleu plein, traversé par deux nappes de lumière qui se croisent en bas à droite.
    float bend = exp(-t / (bevel * 1.6));
    float2 uv = (p - n * bend * bevel * 3.4) / res;
    col = mix(float3(0.145, 0.345, 0.965), float3(0.065, 0.190, 0.760), smoothstep(0.0, 1.0, uv.y * 0.8 + 0.25 * (1.0 - uv.x)));
    float side = smoothstep(0.25, 1.0, uv.x);
    float w1 = uv.y - (1.02 - 0.42 * uv.x * uv.x + 0.05 * sin(uv.x * 7.0));
    float w2 = uv.y - (0.70 + 0.24 * sin(uv.x * 2.6 + 0.5));
    col += float3(0.20, 0.42, 0.75) * exp(-w1 * w1 * 60.0) * side * 0.55;
    col += float3(0.35, 0.55, 0.85) * exp(-abs(w1) * 70.0) * side * 0.45;
    col += float3(0.10, 0.30, 0.70) * exp(-w2 * w2 * 34.0) * side * 0.40;
    float2 f = (p - light * res) / res.x;
    col += air * exp(-dot(f, f) * 9.0) * (0.05 + 0.25 * touch);
    a = 1.0;
  } else if (night > 0.0) {
    // La réfraction : près du bord, l'intérieur est vu décalé vers le centre.
    float bend = exp(-t / (bevel * 1.6));
    float2 w = p - n * bend * bevel * 2.6;
    float2 uv = w / res;
    float limb = res.y * level;
    float R = res.x * 1.25;
    float2 c = float2(res.x * 0.5, limb + R);
    float h = length(w - c) - R;
    float sx = res.x * mix(0.50, 0.90, dawn);
    float2 s = float2(sx, c.y - sqrt(max(R * R - (sx - c.x) * (sx - c.x), 0.0)));
    float2 q = (w - s) / res.x;
    float near = exp(-q.x * q.x * 5.0);
    float3 sky = mix(deep, blue, smoothstep(0.0, 1.3, uv.y + 0.18 * uv.x));
    float up = max(h, 0.0) / res.x;
    col = mix(sky, air, exp(-up * 15.0) * (0.10 + 0.55 * near));
    col = mix(col, warm, exp(-dot(q, q) * 60.0) * 0.62);
    float dn = max(-h, 0.0) / res.x;
    float3 ground = mix(deep * 0.75, blue, exp(-dn * 6.0) * (0.12 + 0.42 * near));
    col = mix(col, ground, smoothstep(0.8, -0.8, h));
    col += mix(float3(1.0), warm, 0.3) * exp(-abs(h) / 0.9) * (0.05 + 0.65 * near);
    // Quelques étoiles, seulement dans le ciel sombre.
    float2 cell = floor(p / 19.0);
    float star = step(0.86, hash(cell)) * (1.0 - smoothstep(0.0, 1.1, length(p - (cell + 0.2 + 0.6 * hash(cell + 7.0)) * 19.0)));
    col += star * 0.42 * step(0.0, h) * (1.0 - near * exp(-up * 6.0));
    // La lumière du doigt, prise dans la masse.
    float2 f = (p - light * res) / res.x;
    col += air * exp(-dot(f, f) * 9.0) * 0.30 * touch;
    a = 1.0;
  }

  // Biseau et tranche, avec une dispersion : chaque couleur sort à une profondeur différente.
  float3 depth = float3(t - spread, t, t + spread);
  float3 band = exp(-depth * depth / (bevel * bevel * 0.32));
  float3 edge = band * (lit * 0.85 + back * 0.42) + exp(-t / 0.9) * (0.24 + lit * 0.9 + back * 0.55);
  // La dispersion reste une nuance : sans ce mélange, un verre blanc se borde d'orange.
  edge = mix(float3(dot(edge, float3(0.333))), edge, night + day > 0.0 ? 0.55 : 0.30);
  edge *= rim;
  float ea = clamp(max(edge.r, max(edge.g, edge.b)), 0.0, 1.0);
  col = col * (1.0 - ea * 0.55) + edge;
  a = max(a, ea);
  if (night + day < 0.5) {
    // Sur un fond clair, le blanc ne se voit pas : c'est l'ombre bleutée de l'épaisseur qui dessine le verre.
    float shade = (exp(-t / (bevel * 1.1)) * 0.10 + exp(-t / 0.8) * 0.16) * (0.35 + 0.65 * max(-face, 0.0)) * rim;
    col = col * (1.0 - shade) + float3(0.06, 0.24, 0.72) * shade;
    a = a + shade * (1.0 - a);
  }
  float aa = smoothstep(0.5, -0.5, d);
  col += a > 0.99 ? (hash(p) - 0.5) / 160.0 : 0.0;
  return half4(half3(clamp(col, 0.0, 1.0)) * aa, a * aa);
}`;
const glassEffect = Skia.RuntimeEffect.Make(GLASS);

const REST = { x: 0.22, y: 0.04 };

type LayerProps = { radius: number; material: 'liquid' | 'crystal' | 'aurora' | 'electric'; light?: SharedValue<{ x: number; y: number }>; touch?: SharedValue<number>; dawn?: number };

/** La lumière seule (bords, reflets, nuit), à poser dans une forme : se redessine uniquement si `light` bouge. */
export function GlassLight({ radius, material, light, touch, dawn = 0.3 }: LayerProps) {
  const { scheme } = useTheme();
  const size = useSharedValue({ width: 0, height: 0 });
  const rest = useSharedValue(REST);
  const still = useSharedValue(0);
  const l = light ?? rest;
  const k = touch ?? still;
  const m = materials[scheme];
  const uniforms = useDerivedValue(() => {
    const { width, height } = size.get();
    const p = l.get();
    return {
      res: [Math.max(1, width), Math.max(1, height)],
      radius: Math.min(radius, height / 2),
      light: [p.x, p.y],
      rim: material === 'aurora' || material === 'electric' ? 0.62 : material === 'crystal' ? m.rim : m.rim * 0.8,
      bevel: material === 'crystal' ? 7 : material === 'aurora' || material === 'electric' ? 6 : 4,
      spread: material === 'crystal' ? 1.1 : 0.5,
      night: material === 'aurora' ? 1 : 0,
      day: material === 'electric' ? 1 : 0,
      dawn,
      // Carte basse et large : l'horizon descend, il ne traverse pas le texte.
      level: height / Math.max(1, width) > 0.45 ? 0.66 : 0.88,
      touch: k.get(),
      deep: DEEP,
      blue: BLUE,
      air: AIR,
      warm: WARM,
    };
  });
  if (!glassEffect) return null;
  return (
    // `onLayout` et pas `onSize` : Skia mesure la taille à l'écran, donc rétrécie quand un parent est réduit (la barre du
    // bas qui se tasse au défilement). Le contour se dessinait alors plus petit que le verre.
    <View style={StyleSheet.absoluteFill} pointerEvents="none" onLayout={(e) => size.set({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}>
      <Canvas style={StyleSheet.absoluteFill}>
        <Fill>
          <Shader source={glassEffect} uniforms={uniforms} />
        </Fill>
      </Canvas>
    </View>
  );
}
const DEEP = rgb(aurora.abyss);
const BLUE = rgb('#0A3AC4');
const AIR = rgb(aurora.glacier);
const WARM = rgb(aurora.dawn);
/** Sous le verre peint, sa teinte moyenne : le texte blanc se lit avant la première image du shader. */
const UNDER = { aurora: '#07144A', electric: '#1C48DD' } as const;

type Props = {
  material?: Material;
  radius?: number;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  children?: ReactNode;
  light?: SharedValue<{ x: number; y: number }>;
  touch?: SharedValue<number>;
  dawn?: number;
  /** Ombre portée (oui par défaut, sauf `frosted`). */
  floating?: boolean;
  onLayout?: (e: LayoutChangeEvent) => void;
};

/**
 * La surface de base. « Réduire la transparence » (iOS) et Android sans flou système : le voile devient presque
 * opaque, la hiérarchie et la lisibilité ne changent pas.
 */
export function Glass({ material = 'liquid', radius = radii.xl, style, contentStyle, children, light, touch, dawn, floating = material !== 'frosted', onLayout }: Props) {
  const { scheme } = useTheme();
  const styles = useStyles();
  const opaque = useReduceTransparency() || Platform.OS !== 'ios';
  const m = materials[scheme];
  // Un seul montage du flou : il se place sous le voile, dans la forme.
  const [blur] = useState(material === 'liquid' || material === 'crystal');
  return (
    <View onLayout={onLayout} style={[{ borderRadius: radius }, floating && { boxShadow: m.shadow }, style]}>
      <View style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: 'hidden' }, material === 'solid' && styles.solid, material === 'aurora' && { backgroundColor: UNDER.aurora }, material === 'electric' && { backgroundColor: UNDER.electric }, material === 'frosted' && (opaque ? styles.solid : styles.frosted)]}>
        {blur && !opaque ? <BlurView intensity={m.blur} tint={scheme === 'dark' ? 'dark' : 'light'} style={StyleSheet.absoluteFill} /> : null}
        {blur ? <View style={[StyleSheet.absoluteFill, { backgroundColor: opaque ? m.veilOpaque : m.veil }]} /> : null}
        {material === 'liquid' || material === 'crystal' || material === 'aurora' || material === 'electric' ? <GlassLight radius={radius} material={material} light={light} touch={touch} dawn={dawn} /> : null}
      </View>
      <View style={contentStyle}>{children}</View>
    </View>
  );
}

const useStyles = makeStyles(({ c, scheme }) => ({
  solid: { backgroundColor: c.card, borderWidth: StyleSheet.hairlineWidth, borderColor: materials[scheme].edgeLow },
  frosted: { backgroundColor: materials[scheme].frosted, borderWidth: 1, borderColor: materials[scheme].edge },
}));
