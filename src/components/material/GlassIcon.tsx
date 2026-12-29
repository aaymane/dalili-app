import { BackdropBlur, BlurMask, Canvas, Fill, Group, LinearGradient, Path, Skia, vec } from '@shopify/react-native-skia';
import { useMemo } from 'react';
import { View } from 'react-native';

import { mix } from '@/lib/color';
import { useTheme } from '@/theme/scheme';

import { GLYPHS, type GlassIconProps } from './glass-icon-shapes';
import { tint } from './soft-glass-shapes';

const P = 5;

/** L'icône en verre : une forme pleine et vive, et devant elle une forme de verre dépoli qui la floute. */
export function GlassIcon({ name, size = 52, color, onMatter }: GlassIconProps) {
  const { scheme } = useTheme();
  const g = GLYPHS[name];
  const [back, front, lines] = useMemo(() => [g.back, g.front, 'lines' in g ? g.lines : ''].map((d) => (d ? Skia.Path.MakeFromSVGString(d) : null)), [g]);
  const { vein } = tint([color, color]);
  const base = onMatter ? vein : color;
  const light = onMatter || scheme === 'dark';
  const k = size / (48 + 2 * P);
  if (!back || !front) return <View style={{ width: size, height: size }} />;
  return (
    <Canvas style={{ width: size, height: size }} pointerEvents="none">
      <Group transform={[{ scale: k }, { translateX: P }, { translateY: P }]}>
        <Path path={back}>
          <LinearGradient start={vec(12, 2)} end={vec(40, 44)} colors={[mix(base, '#FFFFFF', 0.28), mix(base, '#0A1A5E', onMatter ? 0.1 : 0.22)]} />
        </Path>
        <Path path={front} color={mix(color, '#061030', 0.6)} opacity={0.3} transform={[{ translateY: 2 }]}>
          <BlurMask blur={2.4} style="normal" />
        </Path>
        <BackdropBlur blur={3.4} clip={front}>
          <Fill>
            <LinearGradient
              start={vec(6, 6)}
              end={vec(34, 46)}
              colors={light ? ['rgba(255,255,255,0.72)', 'rgba(255,255,255,0.30)'] : [`${mix(color, '#FFFFFF', 0.62)}C8`, `${mix(color, '#FFFFFF', 0.3)}B4`]}
            />
          </Fill>
        </BackdropBlur>
        <Path path={front} style="stroke" strokeWidth={1.1} strokeJoin="round">
          <LinearGradient start={vec(4, 4)} end={vec(36, 46)} colors={['rgba(255,255,255,1)', 'rgba(255,255,255,0.25)', 'rgba(255,255,255,0.8)']} />
        </Path>
        {lines ? <Path path={lines} style="stroke" strokeWidth={2.6} strokeCap="round" strokeJoin="round" color="#FFFFFF" /> : null}
      </Group>
    </Canvas>
  );
}
