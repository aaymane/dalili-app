import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';

import { TiltingStarField } from '@/components/brand/StarField';
import { NightHorizon } from '@/components/material/Horizon';
import { NightStatusBar } from '@/components/layout/NightStatusBar';
import { useTheme } from '@/theme/scheme';

/**
 * Fond nuit des moments de marque (bienvenue, onboarding, chargement) : l'horizon au bord du jour et un ciel étoilé
 * qui suit l'inclinaison du téléphone. `ignite` : les étoiles s'allument depuis le centre (ouverture de l'app).
 */
export function NightBackground({ ignite = false, dawn, at }: { ignite?: boolean; /** Place du soleil sur l'horizon (0 → 1). */ dawn?: number; /** Hauteur de l'horizon (part de l'écran). */ at?: number }) {
  const { gradients } = useTheme();
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <NightStatusBar />
      <LinearGradient colors={gradients.night} style={StyleSheet.absoluteFill} />
      <NightHorizon dawn={dawn} at={at} />
      <TiltingStarField ignite={ignite} />
    </View>
  );
}
