import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';

import { GlassIcon } from '@/components/material/GlassIcon';
import { glyphOf } from '@/components/material/glass-icon-shapes';

import { cityScene } from '../city-scene';

const hex = (v: string) => (/^#[0-9a-f]{6}$/i.test(v) ? v : '#245BFF');

/**
 * L'affiche d'un groupe ou d'un événement : sa photo s'il en a une ; sinon sa ville, la même que sur sa carte.
 * Toujours assez sombre pour un texte blanc. `at` : l'heure de l'événement (la ville s'allume le soir).
 */
export function Artwork({ city, at, uri, cacheKey }: { city: string; at?: string; uri?: string | null; cacheKey?: string | null }) {
  return (
    <View style={StyleSheet.absoluteFill}>
      <Image source={uri ? { uri, cacheKey: cacheKey ?? undefined } : cityScene(city, at)} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition={uri ? 'center' : { left: '50%', top: '12%' }} transition={uri ? 200 : 0} accessibilityIgnoresInvertColors />
      <LinearGradient colors={['rgba(4,8,30,0.42)', 'rgba(4,8,30,0.06)', 'rgba(4,8,30,0.55)']} locations={[0, 0.42, 1]} style={StyleSheet.absoluteFill} />
    </View>
  );
}

/** L'emblème d'un groupe : sa photo, ou son icône en verre dans sa couleur (`onMatter` : posée sur la matière). */
export function Emblem({ colors, emoji, size = 52, uri, cacheKey, onMatter }: { colors: readonly [string, string]; emoji: string; size?: number; uri?: string | null; cacheKey?: string | null; onMatter?: boolean }) {
  if (!uri) return <GlassIcon name={glyphOf(emoji)} size={size} color={hex(colors[0])} onMatter={onMatter} />;
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.32, overflow: 'hidden' }}>
      <Image source={{ uri, cacheKey: cacheKey ?? undefined }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} accessibilityIgnoresInvertColors />
    </View>
  );
}
