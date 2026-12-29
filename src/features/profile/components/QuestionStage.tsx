import { LinearGradient } from 'expo-linear-gradient';
import { useEffect } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import { Globe, placeFor, startOf, useGlobeView } from '@/components/brand/Globe';
import { TiltingStarField } from '@/components/brand/StarField';
import { NightStatusBar } from '@/components/layout/NightStatusBar';
import { EASE_IN_OUT } from '@/theme/motion';
import { aurora } from '@/theme/tokens';

/** Nuit au départ, jour qui se lève à l'arrivée. */
const NIGHT = 92;
const DAY = 44;
/** On vise un peu au sud du lieu : il apparaît au-dessus du titre, pas derrière lui. */
const SOUTH = 21;

/** Hauteur laissée à la Terre au-dessus de la question. */
export const stageHeight = (height: number) => Math.max(48, Math.min(170, height * 0.24 - 108));

type Props = {
  country: string | null;
  from: string;
  to: string | null;
  /** Le vol est tracé (la ville a été demandée). */ flight: boolean;
  /** Déjà en France : la Terre regarde la France, et ta ville s'y allume. */ here?: boolean;
  /** Part du questionnaire déjà faite (0 → 1). */ progress: number;
};

/**
 * La Terre du questionnaire, la même d'un bout à l'autre : elle tourne vers ton pays, le vol se trace quand tu choisis ta
 * ville, l'avion avance et le jour se lève à chaque réponse.
 */
export function QuestionStage({ country, from, to, flight, here, progress }: Props) {
  const { width, height } = useWindowDimensions();
  const reduce = useReducedMotion();
  const w = Math.min(width, 560);
  const start = here ? placeFor(to, 'Paris') : country ? startOf(country, from) : { lon: 3, lat: 34 };
  const end = placeFor(to, 'Paris');
  const aim = flight ? { lon: (start.lon + end.lon) / 2, lat: (start.lat + end.lat) / 2, zoom: 1.08 } : { ...start, zoom: here && to ? 1.35 : country || here ? 1.12 : 1 };
  const view = useGlobeView({ lon: reduce ? aim.lon : aim.lon - 24, lat: aim.lat - SOUTH, zoom: reduce ? aim.zoom : 0.9, draw: 0, sun: NIGHT });
  const plane = useSharedValue(0);
  // Barre du haut comprise : le lieu visé tombe juste au-dessus du titre.
  const top = stageHeight(height) + 40;

  useEffect(() => {
    const go = (v: number, duration = 1100) => (reduce ? v : withTiming(v, { duration, easing: EASE_IN_OUT }));
    view.lon.set(go(aim.lon));
    view.lat.set(go(aim.lat - SOUTH));
    view.zoom.set(go(aim.zoom));
  }, [aim.lon, aim.lat, aim.zoom, reduce, view.lon, view.lat, view.zoom]);

  // Une autre ville : le vol se retrace depuis le départ.
  useEffect(() => {
    view.draw.set(0);
    if (flight) view.draw.set(reduce ? 1 : withDelay(260, withTiming(1, { duration: 1100, easing: EASE_IN_OUT })));
  }, [flight, from, to, country, reduce, view.draw]);

  useEffect(() => {
    const timing = { duration: 1200, easing: EASE_IN_OUT };
    const sun = NIGHT + (DAY - NIGHT) * progress;
    view.sun.set(reduce ? sun : withTiming(sun, timing));
    plane.set(reduce ? progress : withTiming(progress, timing));
  }, [progress, reduce, view.sun, plane]);

  return (
    <View style={[StyleSheet.absoluteFill, { bottom: undefined, height: height * 0.62, overflow: 'hidden', backgroundColor: aurora.abyss }]} pointerEvents="none">
      <NightStatusBar />
      <TiltingStarField />
      <View style={{ position: 'absolute', top: 0, alignSelf: 'center' }}>
        <Globe
          width={width}
          height={top + w * 0.95}
          radius={w * 0.6}
          cy={top + w * 0.3}
          view={view}
          interactive={false}
          routes={flight ? [{ from: start, to: end }] : (here ? to : country) ? [{ from: start, to: start }] : []}
          plane={flight ? plane : undefined}
        />
      </View>
      {/* Le bas s'éteint : la question et les réponses se lisent sur la nuit. */}
      <LinearGradient colors={['#04081700', '#040817B8', '#040817E6']} locations={[0, 0.2, 0.5]} style={{ position: 'absolute', left: 0, right: 0, top: top + 20, bottom: 0 }} />
    </View>
  );
}
