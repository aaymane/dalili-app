import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme/scheme';
import { gradients, materials, radius as radii, type Material } from '@/theme/tokens';

/** Sur le web (sans Skia) : le même gabarit, avec un voile et une ombre CSS. */
export function GlassLight() {
  return null;
}
export function Glass({ material = 'liquid', radius = radii.xl, style, contentStyle, children }: { material?: Material; radius?: number; style?: StyleProp<ViewStyle>; contentStyle?: StyleProp<ViewStyle>; children?: ReactNode; light?: unknown; touch?: unknown; dawn?: number; floating?: boolean }) {
  const { c, scheme } = useTheme();
  const m = materials[scheme];
  const bg = material === 'aurora' ? gradients.hero[0] : material === 'solid' ? c.card : m.veilOpaque;
  return (
    <View style={[{ borderRadius: radius, backgroundColor: bg, borderWidth: 1, borderColor: m.edgeLow, boxShadow: m.shadow }, style]}>
      <View style={contentStyle}>{children}</View>
    </View>
  );
}
