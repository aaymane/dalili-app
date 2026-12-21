import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { StarField } from '@/components/brand/StarField';
import { NightStatusBar } from '@/components/layout/NightStatusBar';
import { mentorNight } from '@/theme/tokens';

/** Le ciel de l'espace mentor : la nuit qui devient turquoise vers l'horizon. Fixe, derrière l'en-tête. */
export function MentorNight() {
  const { height } = useWindowDimensions();
  return (
    <View style={[StyleSheet.absoluteFill, { height: height * 0.72 }]} pointerEvents="none">
      <NightStatusBar />
      <LinearGradient colors={mentorNight} locations={[0, 0.34, 0.74, 1]} start={{ x: 0.1, y: 0 }} end={{ x: 0.55, y: 1 }} style={StyleSheet.absoluteFill} />
      <StarField variant="card" />
    </View>
  );
}
