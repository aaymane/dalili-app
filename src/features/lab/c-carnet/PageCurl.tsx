import { Canvas, Fill, Group, ImageShader, makeImageFromView, Shader, Skia, type SkImage } from '@shopify/react-native-skia';
import { useEffect, useImperativeHandle, useState, type ComponentRef, type ReactNode, type RefObject } from 'react';
import { StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedReaction,
  useAnimatedStyle,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { haptics } from '@/lib/haptics';
import { EASE_IN_OUT, EASE_OUT } from '@/theme/motion';

import { useLabContext } from '../store';

/**
 * La page qui tourne, calculée pixel par pixel par la carte graphique.
 * Modèle : la page s'enroule autour d'un cylindre vertical de rayon r posé sur la ligne de pli. Pour chaque pixel :
 * au-delà du cylindre, la page est partie (on voit la page suivante, assombrie par l'ombre portée) ; sur le
 * cylindre, le recto qui se courbe (ombré vers le bord) ou le verso qui revient par-dessus (papier, encre en
 * transparence) ; avant le pli, la page à plat, recouverte par le rabat du verso quand il existe.
 * En arabe, le carnet se lit de droite à gauche : la page tourne dans l'autre sens.
 */
const CURL = Skia.RuntimeEffect.Make(`
uniform shader image;
uniform float2 size;
uniform float fold;
uniform float r;
uniform float rtl;
uniform float3 paper;

const float PI = 3.14159265;

half4 pageAt(float u, float y) {
  float sx = rtl > 0.5 ? size.x - u : u;
  return image.eval(float2(sx, y));
}

half4 main(float2 xy) {
  float W = size.x;
  float x = rtl > 0.5 ? W - xy.x : xy.x;
  float d = x - fold;
  if (d > r) {
    float sh = 0.30 * exp(-(d - r) / 26.0);
    return half4(0.0, 0.0, 0.0, sh);
  }
  if (d > 0.0) {
    float th = asin(clamp(d / r, 0.0, 1.0));
    float u2 = fold + r * (PI - th);
    float u1 = fold + r * th;
    if (u2 <= W) {
      half4 c = pageAt(u2, xy.y);
      float3 back = mix(paper, float3(c.rgb), 0.08);
      float light = 0.80 + 0.20 * cos(th);
      return half4(half3(back * light), 1.0) * c.a;
    }
    if (u1 <= W) {
      half4 c = pageAt(u1, xy.y);
      float shade = 1.0 - 0.38 * pow(d / r, 2.5);
      return half4(c.rgb * half(shade), c.a);
    }
    return half4(0.0);
  }
  float u = fold + PI * r - d;
  if (u <= W) {
    half4 c = pageAt(u, xy.y);
    float3 back = mix(paper, float3(c.rgb), 0.08);
    float edge = 2.0 * fold - W + PI * r;
    float rim = 1.0 - 0.07 * exp(-(x - edge) / 8.0);
    return half4(half3(back * 0.97 * rim), 1.0) * c.a;
  }
  half4 c = pageAt(x, xy.y);
  if (fold < W - 0.5) {
    float edge = 2.0 * fold - W + PI * r;
    float k = 1.0;
    if (W - fold > PI * r && x < edge) { k *= 1.0 - 0.22 * exp(-(edge - x) / 12.0); }
    k *= 1.0 - 0.12 * exp(d / 14.0);
    c = half4(c.rgb * half(k), c.a);
  }
  return c;
}`);

type Mode = 0 | 1 | 2; // repos, page qui part (avant), page qui revient (arrière)

export type CurlHandle = { turnTo: (i: number) => void };

type Props = {
  pages: ReactNode[];
  index: number;
  onIndex: (i: number) => void;
  /** Pour tourner jusqu'à une page depuis un onglet ou le coin corné. */
  handle: RefObject<CurlHandle | null>;
  width: number;
  height: number;
  paper: [number, number, number];
  /** Change quand le contenu des pages change (case cochée, étape faite) : les photos sont refaites. */
  version: string;
};

/*
 * Vues des pages et leurs photos, hors de React : elles ne servent qu'au moment du geste, jamais au rendu.
 * Le labo n'a qu'un carnet à la fois ; un composant réutilisable les rangerait par instance.
 */
const views: (ComponentRef<typeof View> | null)[] = [null, null, null];
let shots: (SkImage | null)[] = [null, null, null];

async function takeShot(i: number) {
  const view = views[i];
  if (!view) return null;
  try {
    // Le type attendu par Skia date des composants de classe ; la vue native est la même.
    const image = await makeImageFromView({ current: view } as unknown as RefObject<number>);
    if (image) shots[i] = image;
    return image;
  } catch {
    return null; // Photo impossible : la page change quand même, sans pliure.
  }
}

/**
 * Le carnet : des pages empilées, la page courante au-dessus. Le doigt tire la page (de droite à gauche, ou
 * l'inverse en arabe) : la page, photographiée à l'avance (`makeImageFromView`), est pliée par le shader
 * sous le doigt sur le thread de l'interface. Lâchée après 40 % (ou d'un geste vif), elle tourne ; sinon elle
 * retombe à plat en ressort. Déclic `select` à mi-course, `press` quand elle se pose.
 * Mouvement réduit : la page change sans pliure.
 */
export function PageCurl({ pages, index, onIndex, handle, width: W, height: H, paper, version }: Props) {
  const { rtl } = useLabContext();
  const reduce = useReducedMotion();
  const [img, setImg] = useState<SkImage | null>(null);
  // Photo de la page au repos, dessinée en permanence presque invisible : le Canvas et le shader sont déjà prêts
  // au moment du geste (sinon, premier tour = image de 130 à 170 ms, mesuré dans le simulateur).
  const [warm, setWarm] = useState<SkImage | null>(null);
  const [under, setUnder] = useState(Math.min(index + 1, pages.length - 1));
  const R = Math.round(W * 0.11);
  const GONE = -R - 48;
  const dir = rtl ? -1 : 1;

  const fold = useSharedValue(W);
  const mode = useSharedValue<Mode>(0);
  const ready = useSharedValue(0);
  const target = useSharedValue(index);

  // Photos prises à l'avance quand la page est au repos : la photo au début du geste coûtait une image de 130 ms
  // (mesuré dans le simulateur). Effacées dès que le contenu change, pour ne jamais plier une page périmée.
  useEffect(() => {
    shots = [null, null, null];
    if (reduce) return;
    // Après les animations d'entrée de la page (cascade, encre qui se trace).
    const id = setTimeout(() => {
      void takeShot(index).then((image) => image && setWarm(image));
      if (index > 0) void takeShot(index - 1);
    }, 1600);
    return () => clearTimeout(id);
  }, [index, version, reduce]);

  // La vraie page n'est masquée qu'une fois la page pliée dessinée (deux images plus tard) : sinon, flash de la
  // page suivante pendant que le Canvas se monte (vu au ralenti dans le simulateur).
  const show = (image: SkImage) => {
    setImg(image);
    requestAnimationFrame(() => requestAnimationFrame(() => ready.set(1)));
  };
  const prepare = (m: Mode, to: number) => {
    target.set(to);
    if (m === 1) setUnder(to);
    const i = m === 1 ? index : to;
    const cached = shots[i];
    if (cached) show(cached);
    else
      void takeShot(i).then((image) => {
        if (image && mode.get() === m) show(image);
      });
  };
  const finish = () => {
    haptics.press();
    const to = target.get();
    ready.set(0);
    mode.set(0);
    setImg(null);
    onIndex(to);
    setUnder(Math.min(to + 1, pages.length - 1));
  };
  const cancel = () => {
    ready.set(0);
    mode.set(0);
    setImg(null);
  };

  // Onglets et coin corné : la page tourne seule, sur la courbe aller-retour (760 ms).
  useImperativeHandle(handle, () => ({
    turnTo: (to: number) => {
      if (to === index || mode.get() !== 0) return;
      haptics.tap();
      if (reduce) {
        onIndex(to);
        return;
      }
      const m: Mode = to > index ? 1 : 2;
      mode.set(m);
      fold.set(m === 1 ? W : GONE);
      prepare(m, to);
      fold.set(withTiming(m === 1 ? GONE : W, { duration: 760, easing: EASE_IN_OUT }, (done) => done && scheduleOnRN(finish)));
    },
  }));

  // Déclic quand la page passe la moitié.
  useAnimatedReaction(
    () => mode.get() !== 0 && fold.get() < W * 0.5,
    (past, prev) => {
      if (prev != null && past !== prev) scheduleOnRN(haptics.select);
    },
  );

  const N = pages.length;
  const pan = Gesture.Pan()
    .activeOffsetX([-14, 14])
    .failOffsetY([-18, 18])
    .onStart((e) => {
      if (mode.get() !== 0) return;
      const forward = dir * e.translationX < 0;
      if (forward && index < N - 1) {
        mode.set(1);
        fold.set(W);
        target.set(index + 1);
        if (!reduce) scheduleOnRN(prepare, 1, index + 1);
      } else if (!forward && index > 0) {
        mode.set(2);
        fold.set(GONE);
        target.set(index - 1);
        if (!reduce) scheduleOnRN(prepare, 2, index - 1);
      }
    })
    .onChange((e) => {
      const m = mode.get();
      if (m === 1) fold.set(Math.max(GONE, Math.min(W, W - Math.max(0, -dir * e.translationX) * 0.9)));
      else if (m === 2) fold.set(Math.max(GONE, Math.min(W, GONE + Math.max(0, dir * e.translationX) * 1.3)));
    })
    .onEnd((e) => {
      const m = mode.get();
      const v = dir * e.velocityX;
      const ms = reduce ? 1 : 380;
      if (m === 1) {
        if (fold.get() < W * 0.6 || v < -500) fold.set(withTiming(GONE, { duration: ms, easing: EASE_OUT }, (done) => done && scheduleOnRN(finish)));
        else fold.set(withSpring(W, { damping: 26, stiffness: 240, velocity: -v }, (done) => done && scheduleOnRN(cancel)));
      } else if (m === 2) {
        if (fold.get() > W * 0.35 || v > 500) fold.set(withTiming(W, { duration: ms, easing: EASE_OUT }, (done) => done && scheduleOnRN(finish)));
        else fold.set(withSpring(GONE, { damping: 26, stiffness: 240, velocity: v }, (done) => done && scheduleOnRN(cancel)));
      }
    });

  const uniforms = useDerivedValue(() => ({ size: [W, H], fold: fold.get(), r: R, rtl: rtl ? 1 : 0, paper }));

  return (
    <GestureDetector gesture={pan}>
      <View style={{ width: W, height: H }}>
        {pages.map((p, i) => (
          <Page key={i} i={i} z={i === index ? 3 : i === under ? 2 : 1} hide={i === index} mode={mode} ready={ready}>
            {p}
          </Page>
        ))}
        {(img ?? warm) && CURL ? (
          <Canvas style={[StyleSheet.absoluteFill, { zIndex: 4 }]} pointerEvents="none">
            <Group opacity={img ? 1 : 0.004}>
              <Fill>
                <Shader source={CURL} uniforms={uniforms}>
                  <ImageShader image={img ?? warm} fit="fill" rect={{ x: 0, y: 0, width: W, height: H }} />
                </Shader>
              </Fill>
            </Group>
          </Canvas>
        ) : null}
      </View>
    </GestureDetector>
  );
}

function Page({ i, z, hide, mode, ready, children }: { i: number; z: number; hide: boolean; mode: { get: () => Mode }; ready: { get: () => number }; children: ReactNode }) {
  // La page qui part est remplacée par sa photo pliée : la vraie est masquée tant que la photo est prête.
  const s = useAnimatedStyle(() => ({ opacity: hide && mode.get() === 1 && ready.get() === 1 ? 0 : 1 }));
  return (
    <Animated.View
      ref={(v: ComponentRef<typeof View> | null) => {
        views[i] = v;
      }}
      collapsable={false} style={[StyleSheet.absoluteFill, { zIndex: z }, s]} importantForAccessibility={z === 3 ? 'auto' : 'no-hide-descendants'} accessibilityElementsHidden={z !== 3}>
      {children}
    </Animated.View>
  );
}
