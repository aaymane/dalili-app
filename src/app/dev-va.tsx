import { Redirect, router, useLocalSearchParams, type Href } from 'expo-router';
import { useEffect } from 'react';

import { devScroll } from '@/components/layout/chrome';

/**
 * Mode développement : /dev-va?to=%2Foutils%2Fbudget&y=500 ferme tout ce qui est ouvert, ouvre un seul écran, puis défile.
 * Les captures en série restent justes : sans lui, des fenêtres empilées finissent par ignorer les liens suivants.
 */
export default function DevVa() {
  const { to, y } = useLocalSearchParams<{ to?: string; y?: string }>();
  useEffect(() => {
    if (!__DEV__ || !to) return;
    if (router.canDismiss()) router.dismissAll();
    else if (router.canGoBack()) router.back();
    // Hors du nettoyage de l'effet : cet écran est déjà fermé quand ces minuteries sonnent.
    setTimeout(() => router.navigate(to as Href), 650);
    if (y) setTimeout(() => devScroll.set(Number(y) + Math.random() * 0.01), 1900);
  }, [to, y]);
  return __DEV__ ? null : <Redirect href="/" />;
}
