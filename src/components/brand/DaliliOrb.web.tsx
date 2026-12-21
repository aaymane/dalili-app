import { LinearGradient } from 'expo-linear-gradient';

export type OrbState = 'rest' | 'listen' | 'think' | 'answer' | 'success' | 'error';
/** Sur le web (sans Skia) : une bille en dégradé, même gabarit. */
export function DaliliOrb({ size = 132 }: { size?: number; state?: OrbState; signal?: number; surface?: 'dark' | 'light'; still?: boolean }) {
  return <LinearGradient colors={['#0A3AC4', '#8FD0FF', '#1769E8']} style={{ width: size * 0.78, height: size * 0.78, margin: size * 0.11, borderRadius: size }} />;
}
