import Svg, { Path } from 'react-native-svg';

import { mix } from '@/lib/color';

import { GLYPHS, type GlassIconProps } from './glass-icon-shapes';

/** Sur le web (sans Skia) : la même icône, sans le flou. */
export function GlassIcon({ name, size = 52, color, onMatter }: GlassIconProps) {
  const g = GLYPHS[name];
  return (
    <Svg width={size} height={size} viewBox="-5 -5 58 58">
      <Path d={g.back} fill={onMatter ? mix(color, '#FFFFFF', 0.5) : color} />
      <Path d={g.front} fill={mix(color, '#FFFFFF', 0.55)} fillOpacity={0.85} stroke="#fff" strokeWidth={1.1} />
      {'lines' in g ? <Path d={g.lines} fill="none" stroke="#fff" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" /> : null}
    </Svg>
  );
}
