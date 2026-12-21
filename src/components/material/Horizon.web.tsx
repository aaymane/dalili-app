import { LinearGradient } from 'expo-linear-gradient';

/** Sur le web, Skia exige CanvasKit (≈ 3 Mo) : l'horizon devient un simple dégradé. */
export function Horizon({ top, base }: { top: readonly string[]; base: string }) {
  return <LinearGradient pointerEvents="none" colors={[top[0], top[1] ?? top[0], base]} locations={[0, 0.55, 1]} style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 400 }} />;
}

export function NightHorizon(_: { dawn?: number; at?: number }) {
  return <LinearGradient pointerEvents="none" colors={['#040817', '#0B2A8C', '#030614']} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} />;
}
