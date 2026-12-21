import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet } from 'react-native';

/** Sur le web (sans Skia) : la même nuit, en dégradé. */
export function AiSky(_: { busy: boolean; home: boolean; orbY: number; waveY: number }) {
  return <LinearGradient colors={['#030510', '#02030A', '#0A33C8', '#5C9EFF']} locations={[0, 0.5, 0.86, 1]} style={StyleSheet.absoluteFill} pointerEvents="none" />;
}
