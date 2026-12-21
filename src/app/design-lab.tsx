import { Redirect } from 'expo-router';
import type { ComponentType } from 'react';

/** Dalili Design Lab : le banc d'essai interne du design system (docs/AURORA.md). Absent de la production. */
// eslint-disable-next-line @typescript-eslint/no-require-imports
const DesignLab: ComponentType | null = __DEV__ ? require('@/features/design-lab/DesignLab').DesignLab : null;

export default function DesignLabRoute() {
  if (!DesignLab) return <Redirect href="/" />;
  return <DesignLab />;
}
