import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/scheme';

import { FOLDER_TOP, tint } from './soft-glass-shapes';

/** Sur le web (sans Skia) : les mêmes objets, en dégradés. */
type Look = { id: string; colors: readonly [string, string]; uri?: string | number | null };

export function Marble({ colors }: Look & { width: number; height: number }) {
  const k = tint(colors);
  return <LinearGradient colors={[k.deep, k.main]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />;
}

export function GlassFolder({ width, height, top = FOLDER_TOP, children, ...look }: Look & { width: number; height: number; top?: number; papers?: string[]; open?: unknown; children?: ReactNode }) {
  const { c } = useTheme();
  return (
    <View style={{ width, height }}>
      <View style={{ position: 'absolute', top: top - 30, left: 0, right: 0, bottom: 0, borderRadius: 18, overflow: 'hidden' }}>
        <Marble {...look} width={width} height={height} />
      </View>
      <View style={{ position: 'absolute', top, left: 0, right: 0, bottom: 0, borderRadius: 18, backgroundColor: c.card, opacity: 0.92 }} />
      <View style={StyleSheet.absoluteFill}>{children}</View>
    </View>
  );
}

export function GlassTicket({ width, height, fold, children, ...look }: Look & { width: number; height: number; fold: number; children?: ReactNode }) {
  const { c } = useTheme();
  return (
    <View style={{ width, height, borderRadius: 24, overflow: 'hidden' }}>
      <Marble {...look} width={width} height={height} />
      <View style={{ position: 'absolute', top: fold, left: 0, right: 0, bottom: 0, backgroundColor: c.card, opacity: 0.92 }} />
      {children}
    </View>
  );
}

export function GlassCard({ from, ...rest }: Look & { width: number; height: number; kind: 'arc' | 'plate'; from: number; children?: ReactNode }) {
  return <GlassTicket {...rest} fold={from} />;
}
