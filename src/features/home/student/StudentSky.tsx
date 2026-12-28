import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useMemo } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useAnimatedReaction, useDerivedValue, useReducedMotion, useSharedValue, withDelay, withTiming, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Globe, placeFor, startOf, useGlobeView } from '@/components/brand/Globe';
import { StarField } from '@/components/brand/StarField';
import { NightStatusBar } from '@/components/layout/NightStatusBar';
import { useScrollY } from '@/components/motion/scroll';
import { EASE_IN_OUT, EASE_OUT } from '@/theme/motion';
import { aurora } from '@/theme/tokens';

import { along } from './voyage';

/** La fenêtre laissée à la Terre : tout ce qui reste une fois l'énoncé, la réglette et la carte posés. */
export function useEarthWindow() {
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  return Math.round(Math.min(280, Math.max(118, height - insets.top - insets.bottom - 592)));
}

const RAD = Math.PI / 180;
/** Le soleil : la nuit au début du parcours, plein jour quand tout est fait. */
const sunAt = (progress: number) => {
  'worklet';
  return 122 - 62 * progress;
};
/** L'arrivée depuis l'espace ne se joue qu'une fois par lancement. */
let landed = false;

type Props = { country?: string | null; from?: string | null; to?: string | null; /** La page montrée (avec ses décimales sous le doigt). */ pos: SharedValue<number>; flight: number[]; light: number[] };

/**
 * Le ciel de l'accueil étudiant : la vraie Terre, TON trajet, et l'avion à sa vraie place dessus. Tout suit la page
 * montrée : l'avion avance, la Terre tourne sous lui, le soleil se lève. En défilant, on plonge vers la ville
 * d'arrivée. Aucune boucle au repos : rien ne se dessine si rien ne bouge.
 */
export function StudentSky({ country, from, to, pos, flight, light }: Props) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reduce = useReducedMotion();
  const scrollY = useScrollY();
  const gap = useEarthWindow();
  const radius = Math.min(width, 560) * 0.84;
  const cy = insets.top + 168 + radius;
  const route = useMemo(() => ({ from: startOf(country, from), to: placeFor(to, 'Paris') }), [country, from, to]);
  const still = reduce || landed;
  const view = useGlobeView({ lon: 0, lat: 0, draw: still ? 1 : 0 });
  const { lon, lat, zoom, draw, sun } = view;
  /** 0 = encore loin dans l'espace, 1 = au-dessus de la route. */
  const near = useSharedValue(still ? 1 : 0);

  useEffect(() => {
    if (!still) {
      near.set(withTiming(1, { duration: 1900, easing: EASE_OUT }));
      draw.set(withDelay(900, withTiming(1, { duration: 1300, easing: EASE_IN_OUT })));
    }
    landed = true;
    // Une seule fois, à l'ouverture.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** La part du parcours faite au moment où l'avion se pose. */
  const landing = light[Math.max(0, flight.findIndex((x) => x >= 1))] ?? 1;
  const plane = useDerivedValue(() => along(flight, pos.get()));
  // Tout ce qui déplace la caméra, lu au même endroit : la page, le défilement, et l'arrivée du lancement.
  useAnimatedReaction(
    () => ({ f: along(flight, pos.get()), l: along(light, pos.get()), y: reduce ? 0 : Math.min(gap + 260, Math.max(-90, scrollY?.get() ?? 0)), n: near.get() }),
    ({ f, l, y, n }) => {
      const dive = Math.max(0, y) / (gap + 260);
      // Une fois posé, chaque étape rapproche encore de la ville.
      const near2 = f >= 1 ? Math.max(0, l - landing) / Math.max(0.01, 1 - landing) : 0;
      const z = 1 + 0.34 * dive + 0.22 * near2 + Math.min(0, y) * 0.0012;
      // On regarde entre le milieu du trajet et l'avion ; en plongeant, la ville d'arrivée prend le centre.
      const k = 0.5 + (f - 0.5) * 0.7;
      const w = k + (1 - k) * dive;
      // Où ce point tombe à l'écran : dans la fenêtre, puis un peu plus haut quand on descend.
      const up = radius - gap * ((gap < 180 ? 0.44 : 0.62) - 0.2 * dive);
      lon.set(route.from.lon + (route.to.lon - route.from.lon) * w - 46 * (1 - n));
      lat.set(route.from.lat + (route.to.lat - route.from.lat) * w - Math.asin(Math.min(0.98, Math.max(0, up) / (radius * z))) / RAD);
      zoom.set(z);
      sun.set(sunAt(l));
    },
    [route, flight, light, gap, radius, reduce, landing],
  );

  return (
    <View style={[StyleSheet.absoluteFill, { height: height * 0.75, backgroundColor: aurora.abyss, overflow: 'hidden' }]} pointerEvents="none">
      <NightStatusBar />
      <StarField variant="card" still />
      <Globe width={width} height={height * 0.75} radius={radius} cy={cy} view={view} routes={[route]} interactive={false} plane={plane} />
      {/* L'énoncé se lit toujours sur la nuit, jamais sur les nuages. */}
      <LinearGradient colors={['#040817E6', '#040817A6', '#04081700']} locations={[0, 0.6, 1]} style={{ position: 'absolute', left: 0, right: 0, top: 0, height: insets.top + 220 }} />
    </View>
  );
}
