import { BackdropBlur, BlurMask, Canvas, Circle, Fill, Group, Image as SkImage, LinearGradient, Path, RadialGradient, RoundedRect, Shader, Skia, useImage, vec } from '@shopify/react-native-skia';
import { useMemo, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useDerivedValue, useSharedValue, type SharedValue } from 'react-native-reanimated';

import { Text } from '@/components/ui/Text';
import { useIsRTL } from '@/i18n';
import { mix } from '@/lib/color';
import { useReduceTransparency } from '@/lib/useReduceTransparency';
import { useTheme } from '@/theme/scheme';

import { rgb } from './color';
import { FOLDER_TOP, arcPane, folderBack, folderFront, papersFor, roundBox, seedOf, ticketShape, tint } from './soft-glass-shapes';

/**
 * Le verre dépoli (docs/AURORA.md, vague 5). Une matière marbrée, des feuilles, puis une plaque de verre qui floute
 * VRAIMENT ce qu'elle recouvre. Une seule toile par objet, dessinée une fois : elle ne se redessine que si les feuilles
 * bougent.
 */
const MARBLE = `
uniform float2 res;
uniform float seed;
uniform float3 deep;
uniform float3 body;
uniform float3 light;
uniform float3 vein;

float hash(float2 p) {
  float3 q = fract(float3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float noise(float2 p) {
  float2 i = floor(p);
  float2 f = fract(p);
  float2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(mix(hash(i), hash(i + float2(1.0, 0.0)), u.x), mix(hash(i + float2(0.0, 1.0)), hash(i + float2(1.0, 1.0)), u.x), u.y);
}
float fbm(float2 p) {
  float v = 0.0;
  float a = 0.55;
  for (int i = 0; i < 3; i++) {
    v += a * noise(p);
    p = float2(0.8 * p.x - 0.6 * p.y, 0.6 * p.x + 0.8 * p.y) * 2.02 + 7.3;
    a *= 0.42;
  }
  return v;
}
half4 main(float2 p) {
  // L'encre dans l'eau : le bruit se déforme lui-même, étiré dans un sens, comme un liquide qu'on incline.
  float2 u = p / max(res.x, res.y);
  float2 uv = float2(0.82 * u.x - 0.57 * u.y, (0.57 * u.x + 0.82 * u.y) * 0.52) * 2.5 + seed;
  float2 q = float2(fbm(uv), fbm(uv + 5.2));
  float2 r = float2(fbm(uv + 2.2 * q + 1.7), fbm(uv + 2.2 * q + 9.2));
  float f = fbm(uv + 2.0 * r);
  float ribbon = 0.5 + 0.5 * sin((f * 5.2 + r.x * 2.4) * 6.2831);
  float fine = 0.5 + 0.5 * sin((f * 9.0 + q.y * 5.0) * 6.2831);
  float3 col = mix(deep, body, smoothstep(0.05, 0.95, ribbon) * (0.45 + 0.75 * r.y));
  col *= 0.80 + 0.28 * fine;
  col = mix(col, light, pow(ribbon, 7.0) * smoothstep(0.38, 0.72, r.x) * 0.80);
  float thread = pow(1.0 - abs(sin((f * 3.6 + q.x * 2.2) * 3.1416)), 3.5);
  col = mix(col, vein, thread * smoothstep(0.40, 0.66, r.y) * 0.92);
  col += pow(thread, 5.0) * smoothstep(0.45, 0.7, r.y) * 0.22;
  return half4(half3(clamp(col, 0.0, 1.0)), 1.0);
}`;
const marble = Skia.RuntimeEffect.Make(MARBLE);

type Look = { id: string; colors: readonly [string, string]; /** Une photo (lien), ou une image de l'app. */ uri?: string | number | null };

function useMarble({ id, colors }: Look, w: number, h: number) {
  const [a, b] = colors;
  return useMemo(() => {
    const k = tint([a, b]);
    return { res: [w, h], seed: (seedOf(id) % 97) * 1.37, deep: rgb(k.deep), body: rgb(k.main), light: rgb(k.light), vein: rgb(k.vein) };
  }, [id, a, b, w, h]);
}

/** La matière, ou la photo si le créateur en a mis une. */
function Matter({ look, w, h, photo }: { look: Look; w: number; h: number; photo: ReturnType<typeof useImage> }) {
  const uniforms = useMarble(look, w, h);
  if (photo) return <SkImage image={photo} x={0} y={0} width={w} height={h} fit="cover" />;
  // Une image de l'app arrive en un instant : un bleu nuit l'attend, pas une autre matière qui clignoterait.
  if (typeof look.uri === 'number') return <Fill color="#0B1E5C" />;
  return marble ? (
    <Fill>
      <Shader source={marble} uniforms={uniforms} />
    </Fill>
  ) : (
    <Fill color={look.colors[0]} />
  );
}

/** La plaque : flou, voile laiteux plus dense en bas (là où on lit), un halo, et l'arête qui accroche la lumière. */
function Pane({ d, top, w, h, glow }: { d: string; top: number; w: number; h: number; glow: string }) {
  const { scheme } = useTheme();
  const solid = useReduceTransparency();
  const path = useMemo(() => Skia.Path.MakeFromSVGString(d), [d]);
  if (!path) return null;
  const dark = scheme === 'dark';
  const veil = dark
    ? solid ? ['#18234A', '#131D38'] : ['rgba(26,40,86,0.42)', 'rgba(16,25,54,0.84)']
    : solid ? ['#F7F9FD', '#FFFFFF'] : ['rgba(255,253,250,0.50)', 'rgba(255,255,255,0.86)'];
  return (
    <>
      <BackdropBlur blur={13} clip={path}>
        {/* Une lumière de la couleur de l'objet, dans l'épaisseur du verre : sans elle, la nuit floutée vire au gris. */}
        {solid ? null : <Fill color={mix(glow, dark ? '#1A3A8C' : '#FFFFFF', dark ? 0.35 : 0.5)} opacity={dark ? 0.22 : 0.62} />}
        <Fill>
          <LinearGradient start={vec(0, top)} end={vec(0, top + (h - top) * 0.72)} colors={veil} />
        </Fill>
        {solid ? null : (
          <Circle c={vec(w * 0.5, top + (h - top) * 0.42)} r={w * 0.52}>
            <RadialGradient c={vec(w * 0.5, top + (h - top) * 0.42)} r={w * 0.52} colors={[dark ? 'rgba(120,165,255,0.16)' : 'rgba(255,255,255,0.62)', 'rgba(255,255,255,0)']} />
          </Circle>
        )}
      </BackdropBlur>
      <Path path={path} style="stroke" strokeWidth={1.4}>
        <LinearGradient start={vec(0, top)} end={vec(w, h)} colors={dark ? ['rgba(200,222,255,0.55)', 'rgba(200,222,255,0.08)', 'rgba(200,222,255,0.24)'] : ['rgba(255,255,255,1)', 'rgba(255,255,255,0.35)', 'rgba(255,255,255,0.95)']} />
      </Path>
    </>
  );
}

const PAD = 22;

type FolderProps = Look & {
  width: number;
  height: number;
  /** Le haut du verre, depuis le haut de l'objet : au-dessus, on voit la matière et les feuilles. */
  top?: number;
  /** Les papiers rangés dedans (leurs noms) : trois au plus dépassent. */
  papers?: string[];
  /** 0 : rangés dans le dossier ; 1 : sortis en éventail ; au-delà, un peu plus. */
  open?: SharedValue<number>;
  children?: ReactNode;
};

/** Le dossier en verre dépoli : sa matière dépasse derrière l'onglet, ses papiers en sortent, le verre les floute. */
export function GlassFolder({ width: w, height: h, top = FOLDER_TOP, papers = NONE, open, children, ...look }: FolderProps) {
  const { scheme } = useTheme();
  const rtl = useIsRTL();
  const still = useSharedValue(1);
  const k = open ?? still;
  const photo = useImage(look.uri ?? null);
  const back = useMemo(() => Skia.Path.MakeFromSVGString(folderBack(w, h, top)), [w, h, top]);
  const sheets = papersFor(papers.length, w, h, top);
  const dark = scheme === 'dark';
  return (
    <View style={{ width: w, height: h }}>
      {/* En arabe, l'onglet passe de l'autre côté : on retourne le dessin, pas les mots. */}
      <Canvas style={[local.canvas, rtl && { transform: [{ scaleX: -1 }] }]} pointerEvents="none">
        <Group transform={[{ translateX: PAD }, { translateY: PAD }]}>
          {back ? (
            <>
              <Path path={back} color={dark ? 'rgba(0,0,0,0.5)' : 'rgba(24,40,100,0.20)'} transform={[{ translateY: 9 }]}>
                <BlurMask blur={9} style="normal" />
              </Path>
              <Group clip={back}>
                <Matter look={look} w={w} h={h} photo={photo} />
              </Group>
            </>
          ) : null}
          {[...sheets].reverse().map((s) => (
            <Sheet key={s.i} s={s} k={k} look={look} />
          ))}
          <Pane d={folderFront(w, h, top)} top={top} w={w} h={h} glow={look.colors[0]} />
        </Group>
      </Canvas>
      {sheets.map((s) => (
        <SheetTitle key={s.i} s={s} k={k} title={papers[s.i]} rtl={rtl} width={w} />
      ))}
      <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
        {children}
      </View>
    </View>
  );
}
const NONE: string[] = [];

type SheetShape = ReturnType<typeof papersFor>[number];

/** Une feuille : blanche avec ses lignes, ou dans la matière du dossier (une sur deux, comme des pochettes). */
function Sheet({ s, k, look }: { s: SheetShape; k: SharedValue<number>; look: Look }) {
  const uniforms = useMarble({ ...look, id: `${look.id}${s.i}` }, s.w, s.h);
  const move = useDerivedValue(() => [{ translateX: s.x }, { translateY: s.y + (1 - k.get()) * s.rise }, { rotate: s.rot * k.get() }]);
  return (
    <Group transform={move} origin={vec(s.w / 2, s.h / 2)}>
      <RoundedRect x={0} y={3} width={s.w} height={s.h} r={9} color="rgba(14,24,70,0.28)">
        <BlurMask blur={8} style="normal" />
      </RoundedRect>
      {s.white || !marble ? (
        <RoundedRect x={0} y={0} width={s.w} height={s.h} r={9} color="#FFFFFF" />
      ) : (
        <RoundedRect x={0} y={0} width={s.w} height={s.h} r={9}>
          <Shader source={marble} uniforms={uniforms} />
        </RoundedRect>
      )}
      {s.white ? [0.9, 0.7, 0.84, 0.6, 0.78, 0.5].map((n, i) => <RoundedRect key={i} x={11} y={27 + i * 9} width={(s.w - 22) * n} height={3} r={1.5} color="#DCE2EE" />) : null}
    </Group>
  );
}

/** Le nom du papier, posé sur la partie qui dépasse. Décor : le dossier est déjà lu en entier par VoiceOver. */
function SheetTitle({ s, k, title, rtl, width }: { s: SheetShape; k: SharedValue<number>; title?: string; rtl: boolean; width: number }) {
  const move = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - k.get()) * s.rise }, { rotate: `${s.rot * k.get() * (rtl ? -1 : 1)}rad` }], opacity: Math.min(1, k.get() * 1.4) }));
  return (
    <Animated.View pointerEvents="none" accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[{ position: 'absolute', left: rtl ? width - s.x - s.w : s.x, top: s.y, width: s.w, height: s.h, paddingHorizontal: 10, paddingTop: s.i ? 3 : 7 }, move]}>
      <Text variant="caption" color={s.white ? '#1B2440' : '#fff'} numberOfLines={1} maxFontSizeMultiplier={1} style={{ fontSize: 8.5, lineHeight: 12, maxWidth: s.w * 0.86 }}>
        {title}
      </Text>
    </Animated.View>
  );
}

type SlabProps = Look & { width: number; height: number; /** Le contour de l'objet. */ shape: string; /** La plaque de verre, et où elle commence. */ pane: string; paneTop: number; children?: ReactNode };

/** Un objet en verre, de n'importe quelle forme : la matière le remplit, une plaque en floute une partie. */
function GlassSlab({ width: w, height: h, shape: outline, pane, paneTop, children, ...look }: SlabProps) {
  const { scheme } = useTheme();
  const photo = useImage(look.uri ?? null);
  const shape = useMemo(() => Skia.Path.MakeFromSVGString(outline), [outline]);
  return (
    <View style={{ width: w, height: h }}>
      <Canvas style={local.canvas} pointerEvents="none">
        {shape ? (
          <Group transform={[{ translateX: PAD }, { translateY: PAD }]}>
            <Path path={shape} color={scheme === 'dark' ? 'rgba(0,0,0,0.5)' : 'rgba(24,40,100,0.24)'} transform={[{ translateY: 9 }]}>
              <BlurMask blur={8} style="normal" />
            </Path>
            <Group clip={shape}>
              <Matter look={look} w={w} h={h} photo={photo} />
              {/* Le texte blanc se lit sur toutes les matières et toutes les photos. */}
              <Fill>
                <LinearGradient start={vec(0, 0)} end={vec(0, paneTop)} colors={['rgba(4,8,30,0.30)', 'rgba(4,8,30,0.05)', 'rgba(4,8,30,0.55)']} />
              </Fill>
              <Pane d={pane} top={paneTop} w={w} h={h} glow={look.colors[0]} />
            </Group>
          </Group>
        ) : null}
      </Canvas>
      {children}
    </View>
  );
}

/** Le billet en verre : la matière traverse tout, et le talon la floute. Les encoches sont de vraies découpes. */
export function GlassTicket({ fold, ...rest }: Look & { width: number; height: number; /** Où commence le talon. */ fold: number; children?: ReactNode }) {
  const { width: w, height: h } = rest;
  return <GlassSlab {...rest} shape={ticketShape(w, h, fold)} pane={`M0 ${fold} H${w} V${h} H0 Z`} paneTop={fold} />;
}

/**
 * La carte en verre. `arc` : le verre se lève en horizon, un visage s'y pose (mentors) ; `plate` : une plaque flotte
 * dans la matière, avec une marge tout autour (groupes).
 */
export function GlassCard({ kind, from, ...rest }: Look & { width: number; height: number; kind: 'arc' | 'plate'; /** Où commence le verre. */ from: number; children?: ReactNode }) {
  const { width: w, height: h } = rest;
  return <GlassSlab {...rest} shape={roundBox(0, 0, w, h, 28)} pane={kind === 'arc' ? arcPane(w, h, from) : roundBox(7, from, w - 14, h - from - 7, 21)} paneTop={from} />;
}

/** La matière seule, en plein (affiche d'une page, petite date). */
export function Marble({ width, height, ...look }: Look & { width: number; height: number }) {
  const uniforms = useMarble(look, width, height);
  return (
    <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
      <Fill color={mix(look.colors[0], '#081233', 0.6)} />
      {marble ? (
        <Fill>
          <Shader source={marble} uniforms={uniforms} />
        </Fill>
      ) : null}
      <Fill>
        <LinearGradient start={vec(0, 0)} end={vec(0, height)} colors={['rgba(4,8,30,0.42)', 'rgba(4,8,30,0.12)', 'rgba(4,8,30,0.50)']} />
      </Fill>
    </Canvas>
  );
}

const local = StyleSheet.create({ canvas: { position: 'absolute', left: -PAD, top: -PAD, right: -PAD, bottom: -PAD } });
