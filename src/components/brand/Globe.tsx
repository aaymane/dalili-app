import { Canvas, Circle, Fill, Group, ImageShader, Path, Shader, Skia, useImage, vec, type SkPath } from '@shopify/react-native-skia';
import { useIsFocused } from 'expo-router';
import { useEffect } from 'react';
import { AppState, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { cancelAnimation, useDerivedValue, useFrameCallback, useReducedMotion, useSharedValue, withDecay, withDelay, withSpring, type SharedValue } from 'react-native-reanimated';

import { aurora, motion } from '@/theme/tokens';

/**
 * Le globe : une vraie sphère calculée par pixel, dont les terres (Natural Earth, domaine public) sont une trame de
 * points. Il tourne sous le doigt avec son inertie. Les trajets sont de vrais grands cercles, cachés derrière la Terre.
 */
const GLOBE = `
uniform shader land;
uniform float2 res;
uniform float2 center;
uniform float R;
uniform float lon;
uniform float lat;
uniform float3 air;
uniform float3 warm;
uniform float3 blue;
uniform float3 deep;
const float PI = 3.14159265;

half4 main(float2 p) {
  float2 q = (p - center) / R;
  float r2 = dot(q, q);
  float r = sqrt(r2);
  float px = 1.0 / R;
  float2 sunDir = normalize(float2(0.62, -0.78));
  float side = 0.5 + 0.5 * dot(q / max(r, 0.001), sunDir);
  float out1 = max(r - 1.0, 0.0);
  float halo = exp(-out1 * 9.0) * pow(side, 1.6);
  float3 col = mix(blue, air, 0.55 * side) * halo * 0.85 + warm * exp(-out1 * 26.0) * pow(side, 9.0) * 0.6;
  float a = clamp(halo * 0.85, 0.0, 1.0);
  if (r < 1.0) {
    float z = sqrt(1.0 - r2);
    float3 v = float3(q.x, -q.y, z);
    float cl = cos(lat); float sl = sin(lat);
    float3 w = float3(v.x, v.y * cl + v.z * sl, -v.y * sl + v.z * cl);
    float la = asin(clamp(w.y, -1.0, 1.0));
    float lo = atan(w.x, w.z) + lon;
    float stepLa = PI / 96.0;
    float row = floor(la / stepLa) + 0.5;
    float laC = row * stepLa;
    float stepLo = stepLa / max(cos(laC), 0.08);
    float cellLo = (floor(lo / stepLo) + 0.5) * stepLo;
    float2 duv = float2((lo - cellLo) * cos(laC), la - laC) / stepLa;
    float u = fract(cellLo / (2.0 * PI) + 0.5);
    float vv = 0.5 - laC / PI;
    float is = land.eval(float2(u * 1024.0, vv * 512.0)).r;
    float soft = clamp(px / (stepLa * max(z, 0.15)), 0.05, 0.5);
    float dotm = (1.0 - smoothstep(0.33 - soft, 0.33 + soft, length(duv))) * smoothstep(0.35, 0.65, is);
    float day = clamp(dot(v, normalize(float3(0.55, 0.62, 0.55))), 0.0, 1.0);
    float fres = pow(1.0 - z, 3.0);
    float3 sea = mix(deep, blue, 0.10 + 0.42 * day);
    float3 body = sea + mix(blue, air, 0.35 + 0.65 * day) * dotm * (0.35 + 0.85 * day);
    body = mix(body, mix(blue, air, side), fres * (0.25 + 0.75 * side));
    body += warm * pow(1.0 - z, 7.0) * pow(side, 9.0) * 0.9;
    float edge = smoothstep(1.0, 1.0 - 1.6 * px, r);
    col = mix(col, body, edge);
    a = mix(a, 1.0, edge);
  }
  return half4(half3(clamp(col, 0.0, 1.0)) , a);
}`;
const globeEffect = Skia.RuntimeEffect.Make(GLOBE);
const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const COLORS = { air: hex(aurora.glacier), warm: hex(aurora.dawn), blue: hex('#0B45E6'), deep: hex('#050B24') };

export type Place = { lon: number; lat: number };
/** Les villes du parcours : départs du Maghreb, arrivées en France. */
export const PLACES: Record<string, Place> = {
  Casablanca: { lon: -7.6, lat: 33.6 },
  Alger: { lon: 3.06, lat: 36.75 },
  Tunis: { lon: 10.18, lat: 36.8 },
  Paris: { lon: 2.35, lat: 48.86 },
  Lyon: { lon: 4.84, lat: 45.76 },
  Marseille: { lon: 5.37, lat: 43.3 },
  Toulouse: { lon: 1.44, lat: 43.6 },
  Bordeaux: { lon: -0.58, lat: 44.84 },
  Lille: { lon: 3.06, lat: 50.63 },
  Montpellier: { lon: 3.88, lat: 43.61 },
  Nantes: { lon: -1.55, lat: 47.22 },
  Strasbourg: { lon: 7.75, lat: 48.57 },
  Rennes: { lon: -1.68, lat: 48.11 },
  Grenoble: { lon: 5.72, lat: 45.19 },
  Nice: { lon: 7.27, lat: 43.7 },
};
/** La ville connue, sinon le repli. */
export const placeFor = (city: string | null | undefined, fallback: string): Place => (city && PLACES[city]) || PLACES[fallback];
const FROM: Record<string, string> = { MA: 'Casablanca', DZ: 'Alger', TN: 'Tunis' };
/** Le départ : la ville d'origine si on la connaît, sinon la grande ville du pays. */
export const startOf = (country: string | null | undefined, city?: string | null) => placeFor(city, FROM[country ?? 'MA'] ?? 'Casablanca');
const RAD = Math.PI / 180;
const unit = (p: Place) => [Math.cos(p.lat * RAD) * Math.sin(p.lon * RAD), Math.sin(p.lat * RAD), Math.cos(p.lat * RAD) * Math.cos(p.lon * RAD)];
const STEPS = 36;
/** Points d'un grand cercle, soulevés au milieu du trajet (la courbe d'un vol). */
function greatCircle(a: Place, b: Place) {
  const u = unit(a);
  const v = unit(b);
  const om = Math.acos(Math.min(1, u[0] * v[0] + u[1] * v[1] + u[2] * v[2]));
  return Array.from({ length: STEPS + 1 }, (_, i) => {
    const t = i / STEPS;
    const s1 = Math.sin((1 - t) * om) / Math.sin(om);
    const s2 = Math.sin(t * om) / Math.sin(om);
    const lift = 1 + 0.42 * om * Math.sin(Math.PI * t);
    return [0, 1, 2].map((k) => (u[k] * s1 + v[k] * s2) * lift);
  });
}

export type Route = { from: Place; to: Place };
export type GlobeView = { lon: SharedValue<number>; lat: SharedValue<number>; zoom: SharedValue<number>; draw: SharedValue<number> };

/** Position du globe (degrés), zoom (1 = rayon donné) et part des trajets déjà tracée (0 → 1). */
export function useGlobeView(start: { lon: number; lat: number; zoom?: number; draw?: number }): GlobeView {
  return { lon: useSharedValue(start.lon), lat: useSharedValue(start.lat), zoom: useSharedValue(start.zoom ?? 1), draw: useSharedValue(start.draw ?? 1) };
}

type Props = { width: number; height: number; radius: number; cy?: number; view: GlobeView; routes?: Route[]; interactive?: boolean; /** Degrés par seconde au repos. */ drift?: number; /** Vue vers laquelle le globe revient après un geste (le trajet n'est jamais perdu). */ home?: Place };

export function Globe({ width, height, radius, cy = height / 2, view, routes = [], interactive = true, drift = 0, home }: Props) {
  const image = useImage(require('@/assets/aurora/land.png'));
  const reduce = useReducedMotion();
  const focused = useIsFocused();
  const held = useSharedValue(false);
  const { lon, lat, zoom, draw } = view;

  const frame = useFrameCallback((f) => {
    if (!held.get()) lon.set(lon.get() + (drift * Math.min(50, f.timeSincePreviousFrame ?? 16)) / 1000);
  }, false);
  useEffect(() => {
    const update = (s: string | null | undefined) => frame.setActive(drift !== 0 && !reduce && focused && s === 'active');
    update(AppState.currentState);
    const sub = AppState.addEventListener('change', update);
    return () => sub.remove();
  }, [frame, drift, reduce, focused]);

  const pan = Gesture.Pan()
    .enabled(interactive)
    .activeOffsetX([-6, 6])
    .onBegin(() => {
      held.set(true);
      cancelAnimation(lon);
      cancelAnimation(lat);
    })
    .onChange((e) => {
      const k = 57 / (radius * zoom.get());
      lon.set(lon.get() - e.changeX * k);
      lat.set(Math.max(-60, Math.min(75, lat.get() + e.changeY * k)));
    })
    .onEnd((e) => {
      const k = 57 / (radius * zoom.get());
      if (!home) {
        lon.set(withDecay({ velocity: -e.velocityX * k, deceleration: 0.996 }));
        lat.set(withSpring(Math.max(20, Math.min(52, lat.get())), motion.springHeavy));
        return;
      }
      lat.set(withDelay(500, withSpring(home.lat, motion.springHeavy)));
      lon.set(
        withDecay({ velocity: -e.velocityX * k, deceleration: 0.995 }, (done) => {
          // Par le plus court chemin, quel que soit le nombre de tours.
          const turns = Math.round((lon.get() - home.lon) / 360) * 360;
          if (done) lon.set(withDelay(500, withSpring(home.lon + turns, motion.springHeavy)));
        }),
      );
    })
    .onFinalize(() => held.set(false));

  const uniforms = useDerivedValue(() => ({
    res: [width, height],
    center: [width / 2, cy],
    R: radius * zoom.get(),
    lon: lon.get() * RAD,
    lat: lat.get() * RAD,
    ...COLORS,
  }));

  const arcs = routes.map((r) => greatCircle(r.from, r.to));
  // Le trajet, projeté et coupé là où il passe derrière la Terre.
  const project = (p: number[]) => {
    'worklet';
    const a = lon.get() * RAD;
    const b = lat.get() * RAD;
    const x = p[0] * Math.cos(a) - p[2] * Math.sin(a);
    const z0 = p[0] * Math.sin(a) + p[2] * Math.cos(a);
    const y = p[1] * Math.cos(b) - z0 * Math.sin(b);
    const z = p[1] * Math.sin(b) + z0 * Math.cos(b);
    const R = radius * zoom.get();
    return { x: width / 2 + x * R, y: cy - y * R, on: z > 0 || x * x + y * y > 1 };
  };
  const trail = useDerivedValue<SkPath>(() => {
    const b = Skia.PathBuilder.Make();
    for (const arc of arcs) {
      let pen = false;
      const end = Math.max(0, Math.min(1, draw.get())) * STEPS;
      for (let i = 0; i <= Math.floor(end); i++) {
        const q = project(arc[i]);
        if (q.on) {
          if (pen) b.lineTo(q.x, q.y);
          else b.moveTo(q.x, q.y);
        }
        pen = q.on;
      }
      const k = Math.floor(end);
      if (pen && k < STEPS) {
        const u = arc[k];
        const v = arc[k + 1];
        const f = end - k;
        const q = project([u[0] + (v[0] - u[0]) * f, u[1] + (v[1] - u[1]) * f, u[2] + (v[2] - u[2]) * f]);
        if (q.on) b.lineTo(q.x, q.y);
      }
    }
    return b.build();
  });

  if (!globeEffect) return <View style={{ width, height }} />;
  return (
    <GestureDetector gesture={pan}>
      <View style={{ width, height }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Canvas style={{ width, height }}>
          {image ? (
            <Fill>
              <Shader source={globeEffect} uniforms={uniforms}>
                <ImageShader image={image} fit="none" tx="repeat" ty="clamp" />
              </Shader>
            </Fill>
          ) : null}
          <Group>
            <Path path={trail} style="stroke" strokeWidth={7} strokeCap="round" strokeJoin="round" color="rgba(255,180,138,0.22)" />
            <Path path={trail} style="stroke" strokeWidth={2.2} strokeCap="round" strokeJoin="round" color="#FFE3D2" />
          </Group>
          {routes.map((r, i) => (
            <Group key={i}>
              <Stop p={unit(r.from)} project={project} color="#DDF1FF" />
              <Stop p={unit(r.to)} project={project} color="#FFB48A" big />
            </Group>
          ))}
        </Canvas>
      </View>
    </GestureDetector>
  );
}

function Stop({ p, project, color, big }: { p: number[]; project: (p: number[]) => { x: number; y: number; on: boolean }; color: string; big?: boolean }) {
  const c = useDerivedValue(() => {
    const q = project(p);
    return vec(q.x, q.y);
  });
  const o = useDerivedValue(() => (project(p).on ? 1 : 0));
  return (
    <Group opacity={o}>
      <Circle c={c} r={big ? 9 : 6.5} color={color} opacity={0.24} />
      <Circle c={c} r={big ? 3.8 : 2.8} color={color} />
    </Group>
  );
}
