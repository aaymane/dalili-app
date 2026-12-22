import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Baby, BookOpen, BriefcaseBusiness, Code, Coffee, Dumbbell, Flower2, HeartHandshake, House, Landmark, Leaf, MoonStar, Music, PartyPopper, Plane, Receipt, Trophy, Users, Utensils, type LucideIcon } from 'lucide-react-native';
import { createElement, useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, Line, LinearGradient as SvgGradient, RadialGradient, Rect, Stop } from 'react-native-svg';

import { mix } from '@/lib/color';

const NIGHT = '#081233';
const hex = (v: string) => (/^#[0-9a-f]{6}$/i.test(v) ? v : '#245BFF');

/** Le signe choisi par le créateur (un emoji dans la base) devient une icône gravée, au trait de l'app. */
const SIGN: Record<string, LucideIcon> = {
  '🗼': Landmark, '🐘': Leaf, '🇲🇦': MoonStar, '🇩🇿': MoonStar, '🇹🇳': MoonStar, '💻': Code, '🌹': Flower2, '🌿': Leaf, '🎶': Music, '⚽': Trophy, '🍵': Coffee,
  '🎾': Trophy, '🧺': Utensils, '🧾': Receipt, '🎉': PartyPopper, '👋': Users, '📚': BookOpen, '💼': BriefcaseBusiness, '🏠': House, '✈️': Plane, '🤝': HeartHandshake, '🏋️': Dumbbell, '👶': Baby,
};
export const Sign = ({ emoji, size }: { emoji: string; size: number }) => createElement(SIGN[emoji] ?? Users, { size, color: '#fff', strokeWidth: 2 });

/** Un nombre stable tiré de l'identifiant : la même image à chaque ouverture. */
const seedOf = (id: string) => [...id].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) % 9973, 7);

/**
 * L'affiche d'un groupe ou d'un événement : sa photo s'il en a une ; sinon une scène dessinée dans ses couleurs,
 * différente pour chacun (un astre et son reflet, des orbites, ou des dunes). Toujours assez sombre pour un texte blanc.
 */
export function Artwork({ id, colors, uri, cacheKey }: { id: string; colors: readonly [string, string]; uri?: string | null; cacheKey?: string | null }) {
  const key = `art${useId().replace(/\W/g, '')}`;
  if (uri)
    return (
      <View style={StyleSheet.absoluteFill}>
        <Image source={{ uri, cacheKey: cacheKey ?? undefined }} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} accessibilityIgnoresInvertColors />
        <LinearGradient colors={['rgba(4,8,30,0.50)', 'rgba(4,8,30,0.12)', 'rgba(4,8,30,0.62)']} locations={[0, 0.45, 1]} style={StyleSheet.absoluteFill} />
      </View>
    );
  const main = hex(colors[0]);
  const deep = mix(hex(colors[1]), NIGHT, 0.6);
  const light = mix(main, '#FFFFFF', 0.45);
  const seed = seedOf(id);
  const kind = seed % 3;
  const x = 238 + (seed % 5) * 12;
  const y = 96 + (seed % 7) * 6;
  return (
    <View style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%" viewBox="0 0 360 280" preserveAspectRatio="xMidYMid slice">
        <Defs>
          <SvgGradient id={`${key}b`} x1="0" y1="0" x2="0.5" y2="1">
            <Stop offset="0" stopColor={mix(deep, NIGHT, 0.35)} />
            <Stop offset="1" stopColor={mix(main, deep, 0.62)} />
          </SvgGradient>
          <SvgGradient id={`${key}s`} x1="0" y1="0" x2="0.4" y2="1">
            <Stop offset="0" stopColor={light} />
            <Stop offset="1" stopColor={mix(main, deep, 0.35)} />
          </SvgGradient>
          <RadialGradient id={`${key}g`} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={main} stopOpacity="0.75" />
            <Stop offset="1" stopColor={main} stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect width="360" height="280" fill={`url(#${key}b)`} />
        <Circle cx={x} cy={y} r="170" fill={`url(#${key}g)`} />
        {kind === 0 ? (
          <G>
            <Circle cx={x} cy={y + 34} r="64" fill={`url(#${key}s)`} />
            <Rect y={y + 48} width="360" height="280" fill={mix(main, deep, 0.78)} />
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <Line key={i} x1={x - 58 + i * 8} x2={x + 58 - i * 8} y1={y + 58 + i * 13} y2={y + 58 + i * 13} stroke={light} strokeOpacity={0.62 - i * 0.09} strokeWidth="3" strokeLinecap="round" />
            ))}
          </G>
        ) : kind === 1 ? (
          <G>
            {[64, 96, 130, 168, 210].map((r, i) => (
              <Circle key={r} cx={x} cy={y + 24} r={r} fill="none" stroke={light} strokeOpacity={0.42 - i * 0.07} strokeWidth="1.4" />
            ))}
            <Circle cx={x} cy={y + 24} r="38" fill={`url(#${key}s)`} />
            <Circle cx={x - 90} cy={y - 9} r="9" fill={light} />
            <Circle cx={x + 40} cy={y + 148} r="6" fill={light} fillOpacity="0.8" />
          </G>
        ) : (
          <G>
            <Circle cx={x + 10} cy={y - 6} r="40" fill={`url(#${key}s)`} />
            <Ellipse cx="300" cy="270" rx="250" ry="118" fill={mix(main, deep, 0.4)} />
            <Ellipse cx="60" cy="300" rx="240" ry="120" fill={mix(main, deep, 0.62)} />
            <Ellipse cx="260" cy="330" rx="280" ry="112" fill={mix(main, deep, 0.82)} />
          </G>
        )}
      </Svg>
    </View>
  );
}

/** L'emblème d'un groupe : sa photo, ou une médaille bombée dans sa couleur, avec son signe gravé. */
export function Emblem({ colors, emoji, size = 52, uri, cacheKey }: { colors: readonly [string, string]; emoji: string; size?: number; uri?: string | null; cacheKey?: string | null }) {
  const main = hex(colors[0]);
  const r = size / 2;
  return (
    <View style={{ width: size, height: size, borderRadius: r, boxShadow: '0px 6px 14px rgba(6,14,50,0.26)' }}>
      <View style={{ flex: 1, borderRadius: r, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
        {uri ? (
          <Image source={{ uri, cacheKey: cacheKey ?? undefined }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} accessibilityIgnoresInvertColors />
        ) : (
          <>
            <LinearGradient colors={[mix(main, '#FFFFFF', 0.12), mix(main, NIGHT, 0.55)]} start={{ x: 0.2, y: 0 }} end={{ x: 0.8, y: 1 }} style={StyleSheet.absoluteFill} />
            <Sign emoji={emoji} size={Math.round(size * 0.42)} />
          </>
        )}
        <View style={[StyleSheet.absoluteFill, { borderRadius: r, boxShadow: `inset 0px 2px 2px rgba(255,255,255,0.55), inset 0px -${Math.round(size * 0.07)}px ${Math.round(size * 0.1)}px rgba(4,10,40,0.32)` }]} />
      </View>
    </View>
  );
}
