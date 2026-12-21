import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, useWindowDimensions } from 'react-native';

import { gradients } from '@/theme/tokens';

export const useEarthWindow = () => 150;
/** Sur le web (sans Skia), la nuit seule. */
export function StudentSky(_: { country?: string | null; from?: string | null; to?: string | null; progress: number }) {
  const { height } = useWindowDimensions();
  return <LinearGradient colors={gradients.night} style={[StyleSheet.absoluteFill, { height: height * 0.75 }]} />;
}
