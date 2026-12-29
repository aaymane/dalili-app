import { BlurMask, Canvas, Circle, Fill, FilterMode, Group, ImageShader, MipmapMode, Path, Shader, Skia, useImage, vec, type SkPath } from '@shopify/react-native-skia';
import { useIsFocused } from 'expo-router';
import { useEffect } from 'react';
import { AppState, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { cancelAnimation, useDerivedValue, useFrameCallback, useReducedMotion, useSharedValue, withDecay, withDelay, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';

import { EASE_OUT } from '@/theme/motion';
import { motion } from '@/theme/tokens';

/**
 * La vraie Terre : images de la NASA (domaine public) posées sur une sphère calculée par pixel. Le jour, les villes
 * allumées la nuit, les nuages d'une vraie journée et leur ombre, le soleil qui se reflète sur la mer, l'air au bord.
 * Textures fabriquées par design/aurora/scripts/terre.cjs. Elle tourne sous le doigt ; les trajets sont de vrais
 * grands cercles, cachés derrière elle.
 */
const GLOBE = `
uniform shader day;
uniform shader maps;
uniform float2 center;
uniform float R;
uniform float lon;
uniform float lat;
uniform float drift;
uniform float3 sun;
const float PI = 3.14159265;

float2 uvOf(float3 v, float shift) {
  float cl = cos(lat); float sl = sin(lat);
  float3 w = float3(v.x, v.y * cl + v.z * sl, -v.y * sl + v.z * cl);
  float la = asin(clamp(w.y, -1.0, 1.0));
  float lo = atan(w.x, w.z) + lon + shift;
  return float2(fract(lo / (2.0 * PI) + 0.5), 0.5 - la / PI);
}
half4 main(float2 p) {
  float2 q = (p - center) / R;
  float r = length(q);
  float px = 1.0 / R;
  // L'air autour de la Terre : une lueur fine, seulement du côté du soleil.
  float2 dir = q / max(r, 0.001);
  float lit = smoothstep(-0.35, 0.95, dot(float3(dir.x, -dir.y, 0.0), sun) + 0.12 * sun.z);
  float o = max(r - 1.0, 0.0);
  float halo = (exp(-o * 34.0) * 0.75 + exp(-o * 9.0) * 0.30) * lit + exp(-o * 30.0) * 0.07;
  float3 col = mix(float3(0.10, 0.36, 1.0), float3(0.46, 0.74, 1.0), exp(-o * 40.0)) * halo;
  float a = clamp(halo, 0.0, 1.0);
  if (r < 1.0) {
    float z = sqrt(1.0 - r * r);
    float3 v = float3(q.x, -q.y, z);
    float2 uv = uvOf(v, 0.0);
    float3 ground = day.eval(uv * float2(3072.0, 1536.0)).rgb;
    float3 m = maps.eval(uv * float2(2048.0, 1024.0)).rgb;
    float cloud = maps.eval(uvOf(v, drift) * float2(2048.0, 1024.0)).g;
    float shade = maps.eval(uvOf(normalize(v + sun * 0.012), drift) * float2(2048.0, 1024.0)).g;
    float ndl = dot(v, sun);
    float light = smoothstep(-0.10, 0.85, ndl);
    float3 surf = pow(ground, float3(0.80)) * float3(1.22, 1.20, 1.26);
    // Les fonds marins de la carte sont trop vifs : la mer redevient profonde.
    surf = mix(surf, surf * surf * float3(0.75, 0.80, 0.72) + float3(0.004, 0.022, 0.070), smoothstep(0.3, 0.7, m.b));
    surf *= 1.0 - 0.45 * shade * light;
    // Le soleil sur la mer : un cœur net et une nappe large.
    float3 hv = normalize(sun + float3(0.0, 0.0, 1.0));
    float s = max(dot(v, hv), 0.0);
    float glint = (pow(s, 220.0) * 0.55 + pow(s, 34.0) * 0.26) * m.b * (1.0 - 0.8 * cloud);
    float3 body = surf * light * 0.98 + float3(1.0, 0.95, 0.86) * glint * smoothstep(0.0, 0.3, ndl);
    body = mix(body, float3(0.96, 0.98, 1.0) * (0.10 + 1.0 * light) * smoothstep(-0.14, 0.2, ndl), cloud * 0.88 * smoothstep(-0.14, 0.12, ndl));
    // Le crépuscule, puis la nuit : les villes s'allument.
    float dusk = exp(-(ndl - 0.03) * (ndl - 0.03) * 90.0);
    body += float3(0.85, 0.34, 0.12) * dusk * 0.10 * (0.5 + 0.5 * cloud);
    float night = 1.0 - smoothstep(-0.12, 0.10, ndl);
    float3 dark = float3(0.010, 0.022, 0.060) + ground * float3(0.030, 0.050, 0.110) + float3(0.05, 0.08, 0.16) * cloud * 0.5;
    body += (dark + (float3(1.0, 0.72, 0.36) * m.r * 1.5 + float3(1.0, 0.92, 0.75) * m.r * m.r * 0.9) * (1.0 - 0.6 * cloud)) * night;
    // L'air vu par la tranche.
    float f = 1.0 - z;
    float air = smoothstep(-0.25, 0.6, ndl);
    body = mix(body, float3(0.28, 0.58, 1.0), pow(f, 2.2) * 0.62 * air);
    body += float3(0.55, 0.80, 1.0) * pow(f, 7.0) * 0.75 * air + float3(0.05, 0.12, 0.34) * pow(f, 4.0) * 0.6;
    float edge = smoothstep(1.0, 1.0 - 1.8 * px, r);
    col = mix(col, body, edge);
    a = mix(a, 1.0, edge);
  }
  return half4(half3(clamp(col, 0.0, 1.0)), max(a, clamp(max(col.r, max(col.g, col.b)), 0.0, 1.0)));
}`;
const globeEffect = Skia.RuntimeEffect.Make(GLOBE);
const SMOOTH = { filter: FilterMode.Linear, mipmap: MipmapMode.None } as const;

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
  Rabat: { lon: -6.84, lat: 34.02 },
  Fès: { lon: -5.0, lat: 34.03 },
  Marrakech: { lon: -8.0, lat: 31.63 },
  Tanger: { lon: -5.83, lat: 35.77 },
  Agadir: { lon: -9.6, lat: 30.42 },
  Oran: { lon: -0.64, lat: 35.7 },
  Constantine: { lon: 6.61, lat: 36.37 },
  Annaba: { lon: 7.77, lat: 36.9 },
  Béjaïa: { lon: 5.08, lat: 36.75 },
  Tlemcen: { lon: -1.32, lat: 34.88 },
  Sfax: { lon: 10.76, lat: 34.74 },
  Sousse: { lon: 10.64, lat: 35.83 },
  Monastir: { lon: 10.83, lat: 35.77 },
  Bizerte: { lon: 9.87, lat: 37.27 },
  Gabès: { lon: 10.1, lat: 33.88 },
  Dakar: { lon: -17.45, lat: 14.7 },
  Abidjan: { lon: -4.0, lat: 5.35 },
  Douala: { lon: 9.7, lat: 4.05 },
  Beyrouth: { lon: 35.5, lat: 33.9 },
};
/** La ville connue, sinon le repli. */
export const placeFor = (city: string | null | undefined, fallback: string): Place => (city && PLACES[city]) || PLACES[fallback];
const FROM: Record<string, string> = { MA: 'Casablanca', DZ: 'Alger', TN: 'Tunis', SN: 'Dakar', CI: 'Abidjan', CM: 'Douala', LB: 'Beyrouth' };
/** Le départ : la ville d'origine si on la connaît, sinon la grande ville du pays. */
export const startOf = (country: string | null | undefined, city?: string | null) => placeFor(city, FROM[country ?? 'MA'] ?? 'Casablanca');
const RAD = Math.PI / 180;
const unit = (p: Place) => [Math.cos(p.lat * RAD) * Math.sin(p.lon * RAD), Math.sin(p.lat * RAD), Math.cos(p.lat * RAD) * Math.cos(p.lon * RAD)];
/** L'avion vu de dessus, le nez vers la droite. */
const PLANE = 'M12 0C12 1 10.6 1.6 9 1.6L3.6 1.6 -1.6 10 -4 10 -1.4 1.6 -6.2 1.6 -8.2 4.4 -10 4.4 -8.8 0 -10 -4.4 -8.2 -4.4 -6.2 -1.6 -1.4 -1.6 -4 -10 -1.6 -10 3.6 -1.6 9 -1.6C10.6 -1.6 12 -1 12 0Z';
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
export type GlobeView = { lon: SharedValue<number>; lat: SharedValue<number>; zoom: SharedValue<number>; draw: SharedValue<number>; /** Où est le soleil, en degrés : 0 = derrière nous (plein jour), 60 = à droite, 150 = il fait nuit. */ sun: SharedValue<number> };

/** Position du globe (degrés), zoom (1 = rayon donné) et part des trajets déjà tracée (0 → 1). */
export function useGlobeView(start: { lon: number; lat: number; zoom?: number; draw?: number; sun?: number }): GlobeView {
  return { lon: useSharedValue(start.lon), lat: useSharedValue(start.lat), zoom: useSharedValue(start.zoom ?? 1), draw: useSharedValue(start.draw ?? 1), sun: useSharedValue(start.sun ?? 58) };
}

type Props = { width: number; height: number; radius: number; cy?: number; view: GlobeView; routes?: Route[]; interactive?: boolean; /** Degrés par seconde au repos. */ drift?: number; /** Vue vers laquelle le globe revient après un geste (le trajet n'est jamais perdu). */ home?: Place; /** Où est l'avion sur le premier trajet (0 → 1) : derrière lui le trait est plein, devant il est pâle. */ plane?: SharedValue<number> };

export function Globe({ width, height, radius, cy = height / 2, view, routes = [], interactive = true, drift = 0, home, plane }: Props) {
  const day = useImage(require('@/assets/aurora/earth-day.webp'));
  const maps = useImage(require('@/assets/aurora/earth-maps.webp'));
  const reduce = useReducedMotion();
  const focused = useIsFocused();
  const held = useSharedValue(false);
  const { lon, lat, zoom, draw, sun } = view;
  // Les images arrivent après l'écran : la Terre se lève, elle n'apparaît pas d'un coup.
  const ready = !!day && !!maps;
  const shown = useSharedValue(0);
  useEffect(() => {
    if (ready) shown.set(withTiming(1, { duration: reduce ? 0 : motion.slow, easing: EASE_OUT }));
  }, [ready, reduce, shown]);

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

  const uniforms = useDerivedValue(() => {
    const s = sun.get() * RAD;
    const up = 0.34;
    const flat = Math.sqrt(1 - up * up);
    return {
      center: [width / 2, cy],
      R: radius * zoom.get(),
      lon: lon.get() * RAD,
      lat: lat.get() * RAD,
      // Les nuages glissent un peu plus vite que le sol : on sent leur hauteur.
      drift: (lon.get() - 3) * RAD * 0.02,
      sun: [Math.sin(s) * flat, up, Math.cos(s) * flat],
    };
  });

  const arcs = routes.map((r) => greatCircle(r.from, r.to));
  const none = useSharedValue(1);
  const at = plane ?? none;
  // Lu directement ici par chaque dessin : Reanimated ne voit pas une valeur lue seulement dans une fonction appelée,
  // et les trajets resteraient figés pendant que la Terre tourne.
  const cam = useDerivedValue(() => ({ a: lon.get() * RAD, b: lat.get() * RAD, R: radius * zoom.get(), x: width / 2, y: cy }));
  const flown = useDerivedValue(() => Math.min(draw.get(), at.get()));
  const trail = useDerivedValue<SkPath>(() => {
    const b = Skia.PathBuilder.Make();
    const view3d = cam.get();
    for (const arc of arcs) {
      let pen = false;
      const end = Math.max(0, Math.min(1, flown.get())) * STEPS;
      for (let i = 0; i <= Math.floor(end); i++) {
        const q = project(arc[i], view3d);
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
        const q = project([u[0] + (v[0] - u[0]) * f, u[1] + (v[1] - u[1]) * f, u[2] + (v[2] - u[2]) * f], view3d);
        if (q.on) b.lineTo(q.x, q.y);
      }
    }
    return b.build();
  });

  // Devant l'avion : la route entière, en pâle.
  const ahead = useDerivedValue<SkPath>(() => {
    const b = Skia.PathBuilder.Make();
    if (!plane || !arcs[0]) return b.build();
    const view3d = cam.get();
    const end = Math.round(Math.max(0, Math.min(1, draw.get())) * STEPS);
    let pen = false;
    for (let i = 0; i <= end; i++) {
      const q = project(arcs[0][i], view3d);
      if (q.on) {
        if (pen) b.lineTo(q.x, q.y);
        else b.moveTo(q.x, q.y);
      }
      pen = q.on;
    }
    return b.build();
  });
  // L'avion, tourné dans le sens de la route.
  const craft = useDerivedValue(() => {
    const arc = arcs[0];
    if (!arc) return [];
    const k = Math.max(0, Math.min(1, flown.get())) * STEPS;
    const i = Math.min(STEPS - 1, Math.floor(k));
    const u = project(arc[i], cam.get());
    const v = project(arc[i + 1], cam.get());
    const f = k - i;
    return [{ translateX: u.x + (v.x - u.x) * f }, { translateY: u.y + (v.y - u.y) * f }, { rotate: Math.atan2(v.y - u.y, v.x - u.x) }];
  });

  if (!globeEffect) return <View style={{ width, height }} />;
  return (
    <GestureDetector gesture={pan}>
      <View style={{ width, height }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Canvas style={{ width, height }}>
          {ready ? (
            <Fill opacity={shown}>
              <Shader source={globeEffect} uniforms={uniforms}>
                <ImageShader image={day} fit="none" tx="repeat" ty="clamp" sampling={SMOOTH} />
                <ImageShader image={maps} fit="none" tx="repeat" ty="clamp" sampling={SMOOTH} />
              </Shader>
            </Fill>
          ) : null}
          <Group>
            {plane ? <Path path={ahead} style="stroke" strokeWidth={1.6} strokeCap="round" strokeJoin="round" color="#CFE6FF" opacity={0.42} /> : null}
            <Path path={trail} style="stroke" strokeWidth={6} strokeCap="round" strokeJoin="round" color="#3D8BFF" opacity={0.75}>
              <BlurMask blur={7} style="normal" />
            </Path>
            <Path path={trail} style="stroke" strokeWidth={2} strokeCap="round" strokeJoin="round" color="#CFE6FF" />
          </Group>
          {routes.map((r, i) => (
            <Group key={i}>
              <Stop p={unit(r.from)} cam={cam} color="#DDF1FF" />
              <Stop p={unit(r.to)} cam={cam} color="#FFD9BF" big />
            </Group>
          ))}
          {plane ? (
            <Group transform={craft}>
              <Circle cx={0} cy={0} r={17} color="#3D8BFF" opacity={0.55}>
                <BlurMask blur={9} style="normal" />
              </Circle>
              <Path path={PLANE} color="#FFFFFF" />
            </Group>
          ) : null}
        </Canvas>
      </View>
    </GestureDetector>
  );
}

type Camera = { a: number; b: number; R: number; x: number; y: number };
/** Un point de la sphère vu à l'écran ; `on` : faux quand il passe derrière la Terre. */
function project(p: number[], v: Camera) {
  'worklet';
  const x = p[0] * Math.cos(v.a) - p[2] * Math.sin(v.a);
  const z0 = p[0] * Math.sin(v.a) + p[2] * Math.cos(v.a);
  const y = p[1] * Math.cos(v.b) - z0 * Math.sin(v.b);
  const z = p[1] * Math.sin(v.b) + z0 * Math.cos(v.b);
  return { x: v.x + x * v.R, y: v.y - y * v.R, on: z > 0 || x * x + y * y > 1 };
}

function Stop({ p, cam, color, big }: { p: number[]; cam: SharedValue<Camera>; color: string; big?: boolean }) {
  const c = useDerivedValue(() => {
    const q = project(p, cam.get());
    return vec(q.x, q.y);
  });
  const o = useDerivedValue(() => (project(p, cam.get()).on ? 1 : 0));
  return (
    <Group opacity={o}>
      <Circle c={c} r={big ? 9 : 6.5} color={color} opacity={0.24} />
      <Circle c={c} r={big ? 3.8 : 2.8} color={color} />
    </Group>
  );
}
