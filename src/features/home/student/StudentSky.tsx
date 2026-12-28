import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useMemo } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useAnimatedReaction, useReducedMotion, withDelay, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Globe, placeFor, startOf, useGlobeView } from '@/components/brand/Globe';
import { StarField } from '@/components/brand/StarField';
import { NightStatusBar } from '@/components/layout/NightStatusBar';
import { useScrollY } from '@/components/motion/scroll';
import { EASE_IN_OUT, EASE_OUT } from '@/theme/motion';
import { aurora } from '@/theme/tokens';

/** La fenêtre laissée à la Terre entre l'énoncé et la feuille (px). */
export const useEarthWindow = () => Math.round(Math.min(240, Math.max(150, useWindowDimensions().height * 0.235)));

const RAD = Math.PI / 180;
/** Le soleil : la nuit au début du parcours, plein jour quand tout est fait. */
const sunAt = (progress: number) => 122 - 62 * progress;
/** L'arrivée depuis l'espace ne se joue qu'une fois par lancement. */
let landed = false;

/**
 * Le ciel de l'accueil étudiant : la vraie Terre qui se lève derrière la feuille, et TON trajet tracé dessus.
 * Elle s'éclaire à mesure que le parcours avance, et tourne un peu quand on fait défiler. Aucune boucle au repos.
 */
export function StudentSky({ country, from, to, progress }: { country?: string | null; from?: string | null; to?: string | null; progress: number }) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reduce = useReducedMotion();
  const scrollY = useScrollY();
  const gap = useEarthWindow();
  const w = Math.min(width, 560);
  const radius = w * 0.84;
  const limb = insets.top + 168;
  const route = useMemo(() => ({ from: startOf(country, from), to: placeFor(to, 'Paris') }), [country, from, to]);
  // Le milieu du trajet tombe au milieu de la fenêtre, un peu à droite de l'axe : la Terre est vue en contre-plongée.
  const tilt = Math.asin(Math.max(0, radius - gap * 0.6) / radius) / RAD;
  const home = useMemo(() => ({ lon: (route.from.lon + route.to.lon) / 2, lat: (route.from.lat + route.to.lat) / 2 - tilt }), [route, tilt]);
  const still = reduce || landed;
  const view = useGlobeView({ lon: home.lon - (still ? 0 : 46), lat: home.lat, draw: still ? 1 : 0, sun: sunAt(progress) });
  const { lon, lat, draw, sun } = view;

  useEffect(() => {
    if (reduce) {
      lon.set(home.lon);
      draw.set(1);
      return;
    }
    lon.set(withTiming(home.lon, { duration: landed ? 900 : 1900, easing: EASE_OUT }));
    if (!landed) draw.set(withDelay(900, withTiming(1, { duration: 1300, easing: EASE_IN_OUT })));
    landed = true;
  }, [home, reduce, lon, draw]);
  useEffect(() => {
    sun.set(reduce ? sunAt(progress) : withTiming(sunAt(progress), { duration: 1600, easing: EASE_IN_OUT }));
  }, [progress, reduce, sun]);
  useAnimatedReaction(
    () => Math.min(gap + 120, Math.max(-80, scrollY?.get() ?? 0)),
    (y) => lat.set(home.lat + (reduce ? 0 : y * 0.045)),
    [home, gap, reduce],
  );

  return (
    <View style={[StyleSheet.absoluteFill, { height: height * 0.75, backgroundColor: aurora.abyss, overflow: 'hidden' }]} pointerEvents="none">
      <NightStatusBar />
      <StarField variant="card" still />
      <Globe width={width} height={height * 0.75} radius={radius} cy={limb + radius} view={view} routes={[route]} interactive={false} home={home} />
      {/* L'énoncé se lit toujours sur la nuit, jamais sur les nuages. */}
      <LinearGradient colors={['#040817E6', '#040817A6', '#04081700']} locations={[0, 0.6, 1]} style={{ position: 'absolute', left: 0, right: 0, top: 0, height: limb + 52 }} />
    </View>
  );
}
