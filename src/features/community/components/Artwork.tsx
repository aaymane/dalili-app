import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Baby, BookOpen, BriefcaseBusiness, Code, Coffee, Dumbbell, Flower2, HeartHandshake, House, Landmark, Leaf, MoonStar, Music, PartyPopper, Plane, Receipt, Trophy, Users, Utensils, type LucideIcon } from 'lucide-react-native';
import { createElement, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Marble } from '@/components/material/SoftGlass';
import { mix } from '@/lib/color';

const NIGHT = '#081233';
const hex = (v: string) => (/^#[0-9a-f]{6}$/i.test(v) ? v : '#245BFF');

/** Le signe choisi par le créateur (un emoji dans la base) devient une icône gravée, au trait de l'app. */
const SIGN: Record<string, LucideIcon> = {
  '🗼': Landmark, '🐘': Leaf, '🇲🇦': MoonStar, '🇩🇿': MoonStar, '🇹🇳': MoonStar, '💻': Code, '🌹': Flower2, '🌿': Leaf, '🎶': Music, '⚽': Trophy, '🍵': Coffee,
  '🎾': Trophy, '🧺': Utensils, '🧾': Receipt, '🎉': PartyPopper, '👋': Users, '📚': BookOpen, '💼': BriefcaseBusiness, '🏠': House, '✈️': Plane, '🤝': HeartHandshake, '🏋️': Dumbbell, '👶': Baby,
};
export const Sign = ({ emoji, size }: { emoji: string; size: number }) => createElement(SIGN[emoji] ?? Users, { size, color: '#fff', strokeWidth: 2 });

/**
 * L'affiche d'un groupe ou d'un événement : sa photo s'il en a une ; sinon la matière marbrée de ses couleurs, la même
 * que sur sa carte. Toujours assez sombre pour un texte blanc.
 */
export function Artwork({ id, colors, uri, cacheKey }: { id: string; colors: readonly [string, string]; uri?: string | null; cacheKey?: string | null }) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  if (uri)
    return (
      <View style={StyleSheet.absoluteFill}>
        <Image source={{ uri, cacheKey: cacheKey ?? undefined }} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} accessibilityIgnoresInvertColors />
        <LinearGradient colors={['rgba(4,8,30,0.50)', 'rgba(4,8,30,0.12)', 'rgba(4,8,30,0.62)']} locations={[0, 0.45, 1]} style={StyleSheet.absoluteFill} />
      </View>
    );
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: mix(hex(colors[0]), NIGHT, 0.6) }]} onLayout={(e) => setSize(e.nativeEvent.layout)}>
      {size.width ? <Marble id={id} colors={colors} width={size.width} height={size.height} /> : null}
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
