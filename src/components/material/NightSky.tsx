import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { StarField } from '@/components/brand/StarField';
import { NightStatusBar } from '@/components/layout/NightStatusBar';
import { mentorNight, studentNight } from '@/theme/tokens';

/** Le ciel des écrans « nuit puis feuille courbe », à la couleur du rôle. Fixe, derrière l'en-tête. */
export function NightSky({ role = 'student', part = 0.78 }: { role?: 'student' | 'mentor'; part?: number }) {
  const { height } = useWindowDimensions();
  return (
    <View style={[StyleSheet.absoluteFill, { height: height * part }]} pointerEvents="none">
      <NightStatusBar />
      <LinearGradient colors={role === 'mentor' ? mentorNight : studentNight} locations={[0, 0.34, 0.74, 1]} start={{ x: 0.1, y: 0 }} end={{ x: 0.55, y: 1 }} style={StyleSheet.absoluteFill} />
      <StarField variant="card" still />
    </View>
  );
}
