import { Plane } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import { EASE_IN_OUT, EASE_OUT } from '@/theme/motion';

import { persona, type Scenario } from '../scenario';
import { labFonts } from '../shared/fonts';
import { LText } from '../shared/LText';
import { useLabContext } from '../store';
import { A } from './theme';

/**
 * Le trajet comme une barre de vol : CMN → LYS, trait plein jusqu'à l'avion (la part d'étapes faites), pointillés
 * ensuite, et trois repères de phase (portes A, B, C) placés au prorata de leurs étapes. L'avion se pose à sa place
 * au premier affichage (900 ms) et glisse quand une étape est faite (1600 ms, aller-retour).
 */
export function RouteStrip({ s }: { s: Scenario }) {
  const { t, rtl } = useLabContext();
  const [w, setW] = useState(0);
  const p = useSharedValue(0);
  const first = useSharedValue(true);
  const dir = rtl ? -1 : 1;

  useEffect(() => {
    const isFirst = first.get();
    first.set(false);
    p.set(
      withDelay(
        isFirst ? 350 : 0,
        withTiming(s.progress, { duration: isFirst ? 900 : 1600, easing: isFirst ? EASE_OUT : EASE_IN_OUT, reduceMotion: ReduceMotion.System }),
      ),
    );
  }, [s.progress, p, first]);

  const fill = useAnimatedStyle(() => ({ width: p.get() * w }));
  const plane = useAnimatedStyle(() => ({ transform: [{ translateX: dir * p.get() * w }, { rotate: rtl ? '-135deg' : '45deg' }] }));

  // Repères de phase : fin de « avant le départ », fin de « l'arrivée », au prorata des étapes.
  const ticks = s.phases.slice(0, -1).map((_, i) => s.phases.slice(0, i + 1).reduce((sum, ph) => sum + ph.total, 0) / s.total);

  return (
    <View accessible accessibilityLabel={`${persona.fromCity} → ${persona.toCity}. ${t('progress', { done: s.doneCount, total: s.total })}`}>
      <View style={styles.codes}>
        <LText font={labFonts.signageHeavy} size={34} lh={36} color={A.white} tracking={1}>
          {persona.fromCode}
        </LText>
        <LText font={labFonts.signageHeavy} size={34} lh={36} color={A.white} tracking={1}>
          {persona.toCode}
        </LText>
      </View>
      <View style={styles.track} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
        <View style={styles.dash} />
        <Animated.View style={[styles.fill, fill]} />
        {ticks.map((x, i) => (
          <View key={i} style={[styles.tick, { start: x * w - 1 }]} />
        ))}
        <Animated.View style={[styles.plane, plane]}>
          <Plane size={18} color={A.white} fill={A.white} />
        </Animated.View>
      </View>
      <View style={styles.codes}>
        <LText font={labFonts.mono} size={10.5} tracking={1.4} color={A.sub} upper>
          {persona.fromCity}
        </LText>
        <LText font={labFonts.mono} size={10.5} tracking={1} color={A.amber}>
          {t('route', { p: Math.round(s.progress * 100) })}
        </LText>
        <LText font={labFonts.mono} size={10.5} tracking={1.4} color={A.sub} upper>
          {persona.toCity}
        </LText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  codes: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  track: { height: 24, justifyContent: 'center', marginVertical: 6 },
  dash: { position: 'absolute', start: 0, end: 0, height: 0, borderTopWidth: 1.5, borderStyle: 'dashed', borderColor: A.lineHi },
  fill: { position: 'absolute', start: 0, height: 2.5, borderRadius: 2, backgroundColor: A.action },
  tick: { position: 'absolute', width: 2, height: 10, borderRadius: 1, backgroundColor: A.faint },
  plane: { position: 'absolute', start: -9, width: 18, height: 18 },
});
