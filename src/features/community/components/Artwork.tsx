import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { GlassIcon } from '@/components/material/GlassIcon';
import { glyphOf } from '@/components/material/glass-icon-shapes';
import { Marble } from '@/components/material/SoftGlass';
import { mix } from '@/lib/color';

const NIGHT = '#081233';
const hex = (v: string) => (/^#[0-9a-f]{6}$/i.test(v) ? v : '#245BFF');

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

/** L'emblème d'un groupe : sa photo, ou son icône en verre dans sa couleur (`onMatter` : posée sur la matière). */
export function Emblem({ colors, emoji, size = 52, uri, cacheKey, onMatter }: { colors: readonly [string, string]; emoji: string; size?: number; uri?: string | null; cacheKey?: string | null; onMatter?: boolean }) {
  if (!uri) return <GlassIcon name={glyphOf(emoji)} size={size} color={hex(colors[0])} onMatter={onMatter} />;
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.32, overflow: 'hidden' }}>
      <Image source={{ uri, cacheKey: cacheKey ?? undefined }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} accessibilityIgnoresInvertColors />
    </View>
  );
}
