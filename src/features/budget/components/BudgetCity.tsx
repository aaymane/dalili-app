import { Canvas, Group, Image as SkiaImage, LinearGradient, Path, Rect, rect, Skia, useImage, vec } from '@shopify/react-native-skia';
import { useEffect, useMemo } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { ReduceMotion, useAnimatedStyle, useDerivedValue, useSharedValue, withDelay, withTiming, type SharedValue } from 'react-native-reanimated';

import type { Icon } from '@/components/icons';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { cityNight } from '@/features/community/city-scene';
import { EASE_SHEET } from '@/theme/motion';
import { aurora } from '@/theme/tokens';

import { towerHeight, TOWER_MAX } from '../city-scale';

export type Expense = { key: string; label: string; value: number; icon: Icon };

export const CITY_HEIGHT = 312;
/** La ligne du sol : les immeubles en sortent, leur reflet part dessous. */
const GROUND = 262;
const DEPTH = 15;
const LIFT = 9;

/** Les fenêtres d'un immeuble : toujours les mêmes pour une dépense donnée. */
function windows(w: number, seed: number) {
  const lit = Skia.PathBuilder.Make();
  const dim = Skia.PathBuilder.Make();
  const cols = Math.max(3, Math.floor((w - 8) / 12));
  const gap = (w - cols * 6) / (cols + 1);
  let r = seed * 7919 + 13;
  for (let y = 12; y < TOWER_MAX + 10; y += 13)
    for (let i = 0; i < cols; i++) {
      r = (r * 16807) % 2147483647;
      (r % 100 < 46 ? lit : dim).addRect(rect(gap + i * (6 + gap), y, 6, 7));
    }
  return { lit: lit.detach(), dim: dim.detach() };
}

function Tower({ x, w, h, on, seed }: { x: number; w: number; h: SharedValue<number>; on: SharedValue<number>; seed: number }) {
  const { lit, dim } = useMemo(() => windows(w, seed), [w, seed]);
  const side = useMemo(() => Skia.Path.MakeFromSVGString(`M${w} 0L${w + DEPTH} ${-LIFT}V${TOWER_MAX + 20}H${w}Z`)!, [w]);
  const roof = useMemo(() => Skia.Path.MakeFromSVGString(`M0 0L${DEPTH} ${-LIFT}H${w + DEPTH}L${w} 0Z`)!, [w]);
  // L'immeuble entier est dessiné une fois ; il monte et descend derrière la ligne du sol, qui le coupe.
  const rise = useDerivedValue(() => [{ translateX: x }, { translateY: GROUND - h.get() }]);
  const opacity = useDerivedValue(() => 0.34 + on.get() * 0.66);
  const body = (
    <Group transform={rise} opacity={opacity}>
      <Rect x={0} y={0} width={w} height={TOWER_MAX + 20}>
        <LinearGradient start={vec(0, 0)} end={vec(0, TOWER_MAX)} colors={['#4F86FF', '#1C47C4', '#0D2A86']} />
      </Rect>
      <Path path={side}>
        <LinearGradient start={vec(0, 0)} end={vec(0, TOWER_MAX)} colors={['#16369B', '#0A1C5C']} />
      </Path>
      <Path path={roof} color="#BCD4FF" />
      <Path path={dim} color="rgba(6,18,66,0.42)" />
      <Path path={lit} color={aurora.dawnSoft} />
    </Group>
  );
  return (
    <>
      <Group clip={rect(0, 0, 2000, GROUND)}>{body}</Group>
      {/* Le reflet dans l'eau : le même immeuble, retourné et tassé. */}
      <Group clip={rect(0, GROUND, 2000, CITY_HEIGHT - GROUND)} opacity={0.26}>
        <Group transform={[{ scaleY: -0.42 }]} origin={vec(0, GROUND)}>
          {body}
        </Group>
      </Group>
    </>
  );
}

function Label({ e, x, w, h, on, selected, onPress }: { e: Expense; x: number; w: number; h: SharedValue<number>; on: SharedValue<number>; selected: boolean; onPress: () => void }) {
  const { icon: Icon } = e;
  const follow = useAnimatedStyle(() => ({ opacity: 0.45 + on.get() * 0.55, transform: [{ translateY: GROUND - h.get() - 54 }] }));
  return (
    <PressableScale onPress={onPress} haptic="select" scaleTo={1} style={[styles.touch, { left: x - 6, width: w + DEPTH + 8 }]} accessibilityLabel={`${e.label}, ${e.value} €`} accessibilityState={{ selected }}>
      <Animated.View style={[styles.label, follow]} pointerEvents="none">
        <Icon size={18} color="#fff" />
        <Text variant="h3" color="#fff" numberOfLines={1}>
          {e.value} €
        </Text>
      </Animated.View>
    </PressableScale>
  );
}

function Pair({ e, i, x, w, max, picked, onPick, part }: { e: Expense; i: number; x: number; w: number; max: number; picked: string | null; onPick: (key: string) => void; part: 'draw' | 'touch' }) {
  const h = useSharedValue(0);
  const on = useSharedValue(1);
  const to = towerHeight(e.value, max);
  const lit = picked === null || picked === e.key ? 1 : 0;
  useEffect(() => {
    h.set(withDelay(i * 55, withTiming(to, { duration: 760, easing: EASE_SHEET, reduceMotion: ReduceMotion.System })));
  }, [to, h, i]);
  useEffect(() => {
    on.set(withTiming(lit, { duration: 220, reduceMotion: ReduceMotion.System }));
  }, [lit, on]);
  return part === 'draw' ? <Tower x={x} w={w} h={h} on={on} seed={i + 3} /> : <Label e={e} x={x} w={w} h={h} on={on} selected={picked === e.key} onPress={() => onPick(e.key)} />;
}

/**
 * Ton mois, vu comme une ville : chaque dépense est un immeuble, sa hauteur est son montant. Changer de ville ou de
 * logement les fait monter ou descendre ; en toucher un l'éclaire et éteint les autres.
 */
export function BudgetCity({ city, expenses, picked, onPick }: { city: string; expenses: Expense[]; picked: string | null; onPick: (key: string) => void }) {
  const { width } = useWindowDimensions();
  const max = Math.max(...expenses.map((e) => e.value));
  const slot = (width - 40) / expenses.length;
  const w = Math.min(64, slot - DEPTH - 10);
  const at = (i: number) => 20 + slot * i + (slot - w - DEPTH) / 2;
  const night = useImage(cityNight(city));
  const top = GROUND - width * 0.75 * (560 / 900);
  const pair = (part: 'draw' | 'touch') => expenses.map((e, i) => <Pair key={e.key} part={part} e={e} i={i} x={at(i)} w={w} max={max} picked={picked} onPick={onPick} />);
  return (
    <View style={{ height: CITY_HEIGHT, direction: 'ltr' }}>
      <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
        {/* La ville choisie, la nuit (sa ligne de sol est à 560 sur 900). Le haut se fond dans le ciel : aucun bord. */}
        {night ? (
          <Group layer opacity={0.85}>
            <SkiaImage image={night} x={0} y={top} width={width} height={width * 0.75} fit="cover" />
            <Rect x={0} y={top} width={width} height={width * 0.75} blendMode="dstIn">
              <LinearGradient start={vec(0, top)} end={vec(0, GROUND)} colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.5)', '#000']} positions={[0, 0.45, 0.8]} />
            </Rect>
          </Group>
        ) : null}
        <Rect x={0} y={GROUND} width={width} height={CITY_HEIGHT - GROUND}>
          <LinearGradient start={vec(0, GROUND)} end={vec(0, CITY_HEIGHT)} colors={['rgba(8,22,74,0.92)', 'rgba(18,60,156,0)']} />
        </Rect>
        {pair('draw')}
        <Rect x={0} y={GROUND - 0.6} width={width} height={1.2}>
          <LinearGradient start={vec(0, 0)} end={vec(width, 0)} colors={['rgba(168,199,255,0)', aurora.glacier, aurora.dawn, 'rgba(255,180,138,0)']} positions={[0, 0.4, 0.62, 1]} />
        </Rect>
      </Canvas>
      {pair('touch')}
    </View>
  );
}

const styles = StyleSheet.create({
  touch: { position: 'absolute', top: 0, height: CITY_HEIGHT },
  label: { alignItems: 'center', gap: 3, paddingEnd: DEPTH - 6 },
});
