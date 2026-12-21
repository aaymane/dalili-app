import { Redirect } from 'expo-router';
import type { ComponentType } from 'react';

/**
 * LABO V2 — trois prototypes de l'accueil étudiant (docs/LABO-V2.md).
 * Mode développement uniquement : en production, `__DEV__` vaut false, le minifieur retire le `require` et tout le
 * code du labo avec ; la route ne fait plus que rediriger vers l'accueil.
 */
// eslint-disable-next-line @typescript-eslint/no-require-imports
const LabScreen: ComponentType | null = __DEV__ ? require('@/features/lab/LabScreen').LabScreen : null;

export default function Labo() {
  if (!LabScreen) return <Redirect href="/" />;
  return <LabScreen />;
}
