import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';

import { devScroll } from '@/components/layout/chrome';

/** Mode développement : /dev-defile?y=600 fait défiler l'écran affiché, pour les captures (scripts/captures.sh). */
export default function DevDefile() {
  const { y } = useLocalSearchParams<{ y?: string }>();
  useEffect(() => {
    if (!__DEV__) return;
    if (router.canGoBack()) router.back();
    setTimeout(() => devScroll.set(Number(y ?? 0) + Math.random() * 0.01), 700);
  }, [y]);
  return __DEV__ ? null : <Redirect href="/" />;
}
