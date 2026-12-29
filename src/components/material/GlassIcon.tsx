import { BackdropBlur, BlurMask, Canvas, Fill, Group, LinearGradient, Path, Skia, SweepGradient, vec } from '@shopify/react-native-skia';
import { useEffect, useMemo } from 'react';
import { View } from 'react-native';
import { useDerivedValue, useReducedMotion, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';

import { mix } from '@/lib/color';
import { useTheme } from '@/theme/scheme';
import { motion } from '@/theme/tokens';

import { GLYPHS, type GlassIconProps } from './glass-icon-shapes';
import { tint } from './soft-glass-shapes';

const P = 5;

/**
 * L'icône en verre : une forme pleine et vive, et devant elle une forme de verre dépoli qui la floute.
 * `assemble` : à l'arrivée, les deux pièces viennent l'une vers l'autre et se posent. `lit` : elles s'écartent un peu
 * quand on choisit, on sent leur épaisseur. La toile ne se redessine que pendant ces mouvements.
 */
export function GlassIcon({ name, size = 52, color, onMatter, assemble, lit }: GlassIconProps) {
  const { scheme } = useTheme();
  const reduce = useReducedMotion();
  const g = GLYPHS[name];
  const [back, front, lines] = useMemo(() => [g.back, g.front, 'lines' in g ? g.lines : ''].map((d) => (d ? Skia.Path.MakeFromSVGString(d) : null)), [g]);
  const { vein } = tint([color, color]);
  const base = onMatter ? vein : color;
  const light = onMatter || scheme === 'dark';
  const k = size / (48 + 2 * P);
  const moving = assemble !== undefined && !reduce;
  const away = useSharedValue(moving ? 1 : 0);
  const apart = useSharedValue(lit ? 1 : 0);
  useEffect(() => {
    if (moving) away.set(withDelay(assemble, withSpring(0, motion.springSoft)));
  }, [moving, assemble, away]);
  useEffect(() => {
    apart.set(reduce ? 0 : withSpring(lit ? 1 : 0, motion.springLiquid));
  }, [lit, reduce, apart]);
  const backMove = useDerivedValue(() => [{ translateX: away.get() * 13 + apart.get() * 1.6 }, { translateY: away.get() * -13 - apart.get() * 1.6 }]);
  const frontMove = useDerivedValue(() => [{ translateX: away.get() * -9 - apart.get() * 1.2 }, { translateY: away.get() * 9 + apart.get() * 1.2 }]);
  const seen = useDerivedValue(() => 1 - Math.min(1, Math.max(0, away.get())));
  if (!back || !front) return <View style={{ width: size, height: size }} />;
  return (
    <Canvas style={{ width: size, height: size }} pointerEvents="none">
      <Group transform={[{ scale: k }, { translateX: P }, { translateY: P }]} opacity={seen}>
        <Group transform={backMove}>
          {/* L'ombre porte la couleur de l'objet : il flotte. */}
          <Path path={back} color={mix(base, '#0A1A5E', 0.3)} opacity={0.34} transform={[{ translateY: 3 }]}>
            <BlurMask blur={3.2} style="normal" />
          </Path>
          <Path path={back}>
            <LinearGradient start={vec(14, 2)} end={vec(38, 44)} colors={[mix(base, '#FFFFFF', 0.42), base, mix(base, '#0A1A5E', onMatter ? 0.12 : 0.3)]} positions={[0, 0.45, 1]} />
          </Path>
          <Path path={back} style="stroke" strokeWidth={0.9} strokeJoin="round">
            <LinearGradient start={vec(16, 2)} end={vec(40, 40)} colors={['rgba(255,255,255,0.85)', 'rgba(255,255,255,0)', 'rgba(255,255,255,0.3)']} />
          </Path>
        </Group>
        <Group transform={frontMove}>
          <Path path={front} color={mix(color, '#061030', 0.5)} opacity={0.34} transform={[{ translateY: 2.6 }]}>
            <BlurMask blur={3} style="normal" />
          </Path>
          <BackdropBlur blur={2.6} clip={front}>
            <Fill>
              <LinearGradient
                start={vec(6, 4)}
                end={vec(34, 46)}
                colors={light ? ['rgba(255,255,255,0.78)', 'rgba(255,255,255,0.26)'] : [`${mix(color, '#FFFFFF', 0.5)}D6`, `${mix(color, '#FFFFFF', 0.08)}C4`]}
              />
            </Fill>
          </BackdropBlur>
          {/* L'épaisseur : la lumière entre par le haut, court à l'intérieur du bord et ressort en bas. */}
          <Group clip={front}>
            <Path path={front} style="stroke" strokeWidth={5} color="#FFFFFF" opacity={0.5} transform={[{ translateY: 1.4 }]}>
              <BlurMask blur={2.2} style="normal" />
            </Path>
            <Path path={front} style="stroke" strokeWidth={3} color={mix(color, '#FFFFFF', 0.35)} opacity={0.55} transform={[{ translateY: -1.6 }]}>
              <BlurMask blur={1.8} style="normal" />
            </Path>
          </Group>
          {/* L'arête : deux éclats opposés, comme sur un verre poli. */}
          <Path path={front} style="stroke" strokeWidth={1.2} strokeJoin="round">
            <SweepGradient c={vec(20, 27)} colors={['#FFFFFF38', '#FFFFFFE6', '#FFFFFF2E', '#FFFFFFFF', '#FFFFFF38']} positions={[0, 0.14, 0.4, 0.64, 1]} />
          </Path>
          {lines ? (
            <>
              <Path path={lines} style="stroke" strokeWidth={2.8} strokeCap="round" strokeJoin="round" color={mix(color, '#061030', 0.4)} opacity={0.35} transform={[{ translateY: 1 }]}>
                <BlurMask blur={1.2} style="normal" />
              </Path>
              <Path path={lines} style="stroke" strokeWidth={2.8} strokeCap="round" strokeJoin="round" color="#FFFFFF" />
            </>
          ) : null}
        </Group>
      </Group>
    </Canvas>
  );
}
