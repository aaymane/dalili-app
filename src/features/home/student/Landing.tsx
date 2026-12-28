import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue } from 'react-native-reanimated';

import { useScrollY } from '@/components/motion/scroll';
import { Text } from '@/components/ui/Text';
import { cityScene } from '@/features/community/city-scene';
import { useT } from '@/i18n';
import { formatTime } from '@/lib/date';
import { aurora } from '@/theme/tokens';

/** L'eau tout en bas des images de ville : la page continue dans sa couleur. */
const WATER = { aube: '#0C1639', soir: '#091133' } as const;
/** Le ciel tout en haut de ces mêmes images : la descente s'y raccorde. */
export const CITY_SKY = '#101B45';

/** L'heure de Paris, relue quand l'accueil revient et à chaque minute tant qu'il est là. */
function useParisTime() {
  const [now, setNow] = useState(() => new Date());
  useFocusEffect(
    useCallback(() => {
      setNow(new Date());
      const timer = setInterval(() => setNow(new Date()), 30_000);
      return () => clearInterval(timer);
    }, []),
  );
  const paris = new Date(now.toLocaleString('en-US', { timeZone: 'Europe/Paris' }));
  return Number.isNaN(paris.getTime()) ? now : paris;
}

/**
 * L'atterrissage : la descente finit au-dessus de ta ville, avec sa vraie heure (elle s'allume le soir). Ce qui t'y
 * attend (billet, rendez-vous, groupes) est posé au bord de l'eau, et la page continue dans la couleur de l'eau.
 */
export function Landing({ city, arrived, children }: { city: string | null; arrived: boolean; children: ReactNode }) {
  const t = useT();
  const { width, height } = useWindowDimensions();
  const reduce = useReducedMotion();
  const scrollY = useScrollY();
  const paris = useParisTime();
  const top = useSharedValue(100000);
  const h = Math.round(Math.min(width, 640) * 0.98);
  // Maroc, Algérie et Tunisie ont la même heure que la France en hiver, pas en été.
  const same = paris.getHours() === new Date().getHours();
  const evening = paris.getHours() >= 17 || paris.getHours() < 6;
  const water = WATER[evening ? 'soir' : 'aube'];
  // La ville se pose : elle arrive un peu plus grande et plus haute, et prend sa place quand on arrive sur elle.
  const settle = useAnimatedStyle(() => {
    const k = reduce ? 1 : Math.min(1, Math.max(0, ((scrollY?.get() ?? 0) + height - top.get()) / (height * 0.9)));
    return { transform: [{ translateY: (1 - k) * -46 }, { scale: 1.14 - 0.14 * k }] };
  });
  return (
    <View onLayout={(e) => top.set(e.nativeEvent.layout.y)}>
      <View style={{ height: h, overflow: 'hidden' }}>
        <Animated.View style={[StyleSheet.absoluteFill, settle]}>
          <Image source={cityScene(city ?? 'France', paris.toISOString())} style={StyleSheet.absoluteFill} contentFit="cover" accessibilityIgnoresInvertColors />
        </Animated.View>
        <LinearGradient colors={[CITY_SKY, `${CITY_SKY}00`]} style={{ position: 'absolute', left: 0, right: 0, top: 0, height: h * 0.34 }} />
        <LinearGradient colors={[`${water}00`, water]} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: h * 0.4 }} />
        <View style={{ paddingHorizontal: 20, paddingTop: 12, gap: 4 }}>
          <Text variant="display" color="#fff">
            {city ? t(arrived ? 'voyage.youAre' : 'voyage.waits', { city }) : t('voyage.waits', { city: t('common.france') })}
          </Text>
          {arrived ? null : (
            <Text variant="smallStrong" color={aurora.dawnSoft}>
              {t(same ? 'voyage.sameTime' : 'voyage.localTime', { time: formatTime(paris) })}
            </Text>
          )}
        </View>
      </View>
      <View style={{ backgroundColor: water, paddingHorizontal: 20, gap: 28, paddingBottom: 600, marginBottom: -600 }}>
        <View style={{ marginTop: -h * 0.24, gap: 28 }}>{children}</View>
      </View>
    </View>
  );
}
