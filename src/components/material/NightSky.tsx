import { LinearGradient } from 'expo-linear-gradient';
import { useEffect } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { StarField } from '@/components/brand/StarField';
import { NightStatusBar } from '@/components/layout/NightStatusBar';
import { EASE_OUT } from '@/theme/motion';
import { mentorNight, sosNight, studentNight } from '@/theme/tokens';

/** Le jour qui se lève : une lumière chaude monte de l'horizon, un peu plus à chaque étape. */
function Dawn({ k }: { k: number }) {
  const o = useSharedValue(k);
  useEffect(() => {
    o.set(withTiming(k, { duration: 700, easing: EASE_OUT }));
  }, [k, o]);
  const style = useAnimatedStyle(() => ({ opacity: Math.min(1, o.get() * 1.6) }));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, style]}>
      <LinearGradient colors={['rgba(255,180,138,0)', 'rgba(255,180,138,0.28)', 'rgba(255,180,138,0.75)']} locations={[0.1, 0.45, 0.8]} style={StyleSheet.absoluteFill} />
    </Animated.View>
  );
}

/** Le ciel des écrans « nuit puis feuille courbe », à la couleur du rôle. Fixe, derrière l'en-tête. `min` : hauteur que le contenu occupe, pour les petits écrans. */
export function NightSky({ role = 'student', part = 0.78, min = 0, dawn = 0 }: { role?: 'student' | 'mentor' | 'sos'; part?: number; min?: number; dawn?: number }) {
  const { height } = useWindowDimensions();
  return (
    <View style={[StyleSheet.absoluteFill, { height: Math.min(height, Math.max(height * part, min)) }]} pointerEvents="none">
      <NightStatusBar />
      <LinearGradient colors={role === 'mentor' ? mentorNight : role === 'sos' ? sosNight : studentNight} locations={[0, 0.34, 0.74, 1]} start={{ x: 0.1, y: 0 }} end={{ x: 0.55, y: 1 }} style={StyleSheet.absoluteFill} />
      {dawn > 0 ? <Dawn k={dawn} /> : null}
      <StarField variant="card" still />
    </View>
  );
}
