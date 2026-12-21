import { LinearGradient } from 'expo-linear-gradient';
import { useEffect } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useReducedMotion, withDelay, withTiming } from 'react-native-reanimated';

import { TiltingStarField } from '@/components/brand/StarField';
import { NightStatusBar } from '@/components/layout/NightStatusBar';
import { EASE_IN_OUT, EASE_OUT } from '@/theme/motion';
import { aurora } from '@/theme/tokens';

import { Globe, PLACES, useGlobeView, type Route } from './Globe';

const HOME = { lon: 3, lat: 36 };
/** Il fait nuit sur la Méditerranée, les villes brillent ; puis le jour se lève pendant que les trajets se tracent. */
const NIGHT = 146;
const DAWN = 64;
const ALL: Route[] = [
  { from: PLACES.Casablanca, to: PLACES.Paris },
  { from: PLACES.Alger, to: PLACES.Lyon },
  { from: PLACES.Tunis, to: PLACES.Marseille },
];

type Props = {
  /** Trajets à tracer (par défaut : les trois pays vers la France). */
  routes?: Route[];
  /** Part tracée, pilotée par l'écran (chargement) ; sinon les trajets se tracent à l'arrivée. */
  progress?: number;
  /** Premier lancement : le globe arrive de loin en tournant, au rythme de l'ouverture. */
  intro?: boolean;
  /** Hauteur du centre du globe (part de l'écran) et rayon (part de la largeur). */
  at?: number;
  scale?: number;
};

/**
 * La scène « Beyond Borders » des moments de marque : la nuit, les étoiles, et le globe où ton trajet se dessine.
 * On peut le faire tourner ; il revient toujours vers la Méditerranée.
 */
export function GlobeStage({ routes = ALL, progress, intro, at = 0.37, scale = 0.6 }: Props) {
  const { width, height } = useWindowDimensions();
  const reduce = useReducedMotion();
  const view = useGlobeView({ ...HOME, lon: intro && !reduce ? -78 : HOME.lon - (reduce ? 0 : 16), zoom: intro && !reduce ? 0.82 : 1, draw: reduce ? 1 : 0, sun: reduce ? DAWN : NIGHT });
  useEffect(() => {
    if (reduce) return;
    const wait = intro ? 500 : 0;
    view.lon.set(withDelay(wait, withTiming(HOME.lon, { duration: intro ? 2600 : 1400, easing: EASE_OUT })));
    view.zoom.set(withDelay(wait, withTiming(1, { duration: intro ? 2600 : 1400, easing: EASE_OUT })));
    if (progress === undefined) view.sun.set(withDelay(intro ? 1500 : 300, withTiming(DAWN, { duration: 3400, easing: EASE_IN_OUT })));
    if (progress === undefined) view.draw.set(withDelay(intro ? 1900 : 500, withTiming(1, { duration: 1700, easing: EASE_IN_OUT })));
    // Joué une fois, à l'arrivée sur l'écran.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (progress === undefined) return;
    view.draw.set(reduce ? progress : withTiming(progress, { duration: 700, easing: EASE_IN_OUT }));
    if (!reduce) view.zoom.set(withTiming(1 + progress * 0.35, { duration: 900, easing: EASE_IN_OUT }));
    // Chargement : le jour se lève au rythme du parcours qu'on prépare.
    if (!reduce) view.sun.set(withTiming(NIGHT + (DAWN - NIGHT) * progress, { duration: 1100, easing: EASE_IN_OUT }));
  }, [progress, reduce, view.draw, view.zoom, view.sun]);
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: aurora.abyss }]}>
      <NightStatusBar />
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <TiltingStarField ignite={!!intro} />
      </View>
      <Globe width={width} height={height} radius={Math.min(width, 520) * scale} cy={height * at} view={view} routes={routes} home={HOME} />
      <LinearGradient pointerEvents="none" colors={['#040817B3', '#04081700']} style={styles.top} />
      {/* Le bas s'éteint : les textes et les boutons se lisent sur la nuit, jamais sur les points. */}
      <LinearGradient pointerEvents="none" colors={['#04081700', '#040817E6', '#040817']} locations={[0, 0.42, 1]} style={[styles.scrim, { top: height * (at + 0.02) }]} />
    </View>
  );
}

const styles = StyleSheet.create({ top: { position: 'absolute', left: 0, right: 0, top: 0, height: 170 }, scrim: { position: 'absolute', left: 0, right: 0, bottom: 0 } });
